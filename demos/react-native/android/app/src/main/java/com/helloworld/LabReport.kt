package com.helloworld
import android.app.Activity
import android.content.Intent
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.uimanager.ViewManager

class ReportPackage : ReactPackage {
  override fun createNativeModules(context:ReactApplicationContext):List<NativeModule> = listOf(LabReport(context))
  override fun createViewManagers(context:ReactApplicationContext):List<ViewManager<*,*>> = emptyList()
}
class LabReport(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  override fun getName() = "LabReport"
  @ReactMethod
  fun language(value: String, promise: Promise) {
    val prefs = ctx.getSharedPreferences("lab", 0)
    if (value == "en" || value == "zh") prefs.edit().putString("language", value).apply()
    promise.resolve(prefs.getString("language", "en"))
  }
  private var pending:Pair<String,Promise>?=null
  init {
    ctx.addActivityEventListener(object: BaseActivityEventListener(){
      override fun onActivityResult(activity:Activity,requestCode:Int,resultCode:Int,data:Intent?){
        if(requestCode!=6182)return
        val (text,promise)=pending?:return
        pending=null
        try {
          val uri=requireNotNull(data?.data)
          requireNotNull(ctx.contentResolver.openOutputStream(uri)).use{it.write(text.toByteArray())}
          promise.resolve(true)
        }catch(e:Exception){promise.reject("SAVE",e)}
      }
    })
  }
  @ReactMethod fun save(text:String,promise:Promise){
    UiThreadUtil.runOnUiThread {
      try {
        val activity=requireNotNull(currentActivity)
        pending=text to promise
        activity.startActivityForResult(Intent(Intent.ACTION_CREATE_DOCUMENT).apply{
          addCategory(Intent.CATEGORY_OPENABLE)
          type="application/json"
          putExtra(Intent.EXTRA_TITLE,"OpenWalnutVoiceRing-RN-${System.currentTimeMillis()}.json")
        },6182)
      }catch(e:Exception){pending=null;promise.reject("SAVE",e)}
    }
  }
}
