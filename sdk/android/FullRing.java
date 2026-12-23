package ai.walnut.owvr;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.view.KeyEvent;
import androidx.lifecycle.Lifecycle;
import androidx.lifecycle.LifecycleEventObserver;
import androidx.lifecycle.LifecycleOwner;
import io.flutter.embedding.android.ExclusiveAppComponent;
import io.flutter.embedding.engine.FlutterEngine;
import io.flutter.embedding.engine.dart.DartExecutor;
import io.flutter.plugin.common.MethodChannel;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONObject;

/** Main-thread client for the full OpenWalnutVoiceRing runtime. One instance per foreground host. */
public final class FullRing implements ExclusiveAppComponent<Activity>, LifecycleEventObserver {
    public interface Reply { void complete(String error, String json); }
    public interface Events { void onEvent(String json); }

    private final Activity activity;
    private final Lifecycle lifecycle;
    private final FlutterEngine engine;
    private final MethodChannel channel;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Set<Pending> requests = new HashSet<>();
    private boolean ready, closing, destroyed;
    private final Runnable startupTimeout = () -> destroy("Startup timed out");
    private final Runnable shutdownTimeout = () -> destroy("Shutdown timed out");

    public FullRing(Activity activity, String account, Events events, Reply opened) {
        this.activity = activity;
        lifecycle = ((LifecycleOwner) activity).getLifecycle();
        engine = new FlutterEngine(activity.getApplicationContext());
        engine.getActivityControlSurface().attachToActivity(this, lifecycle);
        channel = new MethodChannel(engine.getDartExecutor().getBinaryMessenger(), "ai.walnut.owvr/full/v1");
        Pending start = new Pending(opened);
        channel.setMethodCallHandler((call, result) -> {
            result.success(null);
            if ("event".equals(call.method) && !closing) events.onEvent((String) call.arguments);
            if ("ready".equals(call.method) && !closing) {
                channel.invokeMethod("open", "{\"account\":" + JSONObject.quote(account) + "}",
                    new Pending((error, json) -> {
                        main.removeCallbacks(startupTimeout);
                        if (error != null) { destroy(error); return; }
                        ready = true;
                        active(lifecycle.getCurrentState().isAtLeast(Lifecycle.State.RESUMED));
                        start.complete(null, json);
                    }));
            }
        });
        main.postDelayed(startupTimeout, 30000);
        engine.getDartExecutor().executeDartEntrypoint(DartExecutor.DartEntrypoint.createDefault());
        lifecycle.addObserver(this);
    }

    private boolean recovering;

    public void call(String operation, String json, Reply reply) {
        if (!ready || closing || "open".equals(operation) || "close".equals(operation)
                || "lifecycle".equals(operation)) {
            reply.complete("Client unavailable or reserved operation", null);
            return;
        }
        if ("recoverRecording".equals(operation)) {
            boolean consent;
            try {
                consent = Boolean.TRUE.equals(new JSONObject(json).opt("consent"));
            } catch (org.json.JSONException e) {
                consent = false;
            }
            if (recovering || !consent) {
                reply.complete("Recovery pending or missing consent", null);
                return;
            }
            recovering = true;
            Reply finish = (error, result) -> {
                recovering = false;
                reply.complete(error, result);
            };
            call("readHid", "{}", (error, ignored) -> {
                if (error != null) finish.complete(error, null);
                else call("resetHold", json, finish);
            });
            return;
        }
        channel.invokeMethod(operation, json, new Pending(reply));
    }

    public boolean handleKey(KeyEvent event) {
        if (!ready || closing) return false;
        OpenWalnutVoiceRingPlugin plugin = (OpenWalnutVoiceRingPlugin) engine.getPlugins().get(OpenWalnutVoiceRingPlugin.class);
        return plugin != null && plugin.handleKey(event);
    }

    public boolean permissions(int request, String[] names, int[] results) {
        return !closing && engine.getActivityControlSurface().onRequestPermissionsResult(request, names, results);
    }

    private void active(boolean active) {
        if (ready && !closing) channel.invokeMethod("lifecycle", "{\"active\":" + active + "}");
    }

    @Override public void onStateChanged(LifecycleOwner owner, Lifecycle.Event event) {
        if (event == Lifecycle.Event.ON_RESUME) active(true);
        if (event == Lifecycle.Event.ON_PAUSE) active(false);
        if (event == Lifecycle.Event.ON_DESTROY) close((e, j) -> {});
    }

    public void close(Reply reply) {
        if (closing) { reply.complete("Already closing", null); return; }
        closing = true;
        if (!ready) { destroy("Closed during startup"); reply.complete(null, "{}"); return; }
        main.postDelayed(shutdownTimeout, 12000);
        channel.invokeMethod("close", "{}", new Pending((error, json) -> {
            destroy("Closed");
            reply.complete(error, json);
        }));
    }

    private void destroy(String reason) {
        if (destroyed) return;
        closing = destroyed = true;
        main.removeCallbacks(startupTimeout);
        main.removeCallbacks(shutdownTimeout);
        lifecycle.removeObserver(this);
        channel.setMethodCallHandler(null);
        engine.getActivityControlSurface().detachFromActivity();
        engine.destroy();
        for (Pending p : new HashSet<>(requests)) p.complete(reason, null);
    }

    @Override public Activity getAppComponent() { return activity; }
    @Override public void detachFromFlutterEngine() { destroy("Activity detached"); }

    private final class Pending implements MethodChannel.Result {
        final Reply reply;
        Pending(Reply reply) { this.reply = reply; requests.add(this); }
        void complete(String error, String json) {
            if (requests.remove(this)) reply.complete(error, json);
        }
        @Override public void success(Object result) { complete(null, (String) result); }
        @Override public void error(String code, String message, Object details) { complete(code + ": " + message, null); }
        @Override public void notImplemented() { complete("Not implemented", null); }
    }
}
