#import "AppDelegate.h"

#import <React/RCTBundleURLProvider.h>

@implementation AppDelegate

- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(NSDictionary *)launchOptions
{
  self.moduleName = @"HelloWorld";
  // You can add your custom initial props in the dictionary below.
  // They will be passed down to the ViewController used by React Native.
  self.initialProps = @{};

  return [super application:application didFinishLaunchingWithOptions:launchOptions];
}

- (NSURL *)sourceURLForBridge:(RCTBridge *)bridge
{
  return [self bundleURL];
}

- (NSURL *)bundleURL
{
#if DEBUG
  return [[RCTBundleURLProvider sharedSettings] jsBundleURLForBundleRoot:@"index"];
#else
  return [[NSBundle mainBundle] URLForResource:@"main" withExtension:@"jsbundle"];
#endif
}

@end

#import <React/RCTBridgeModule.h>
#import <React/RCTUtils.h>
@interface LabReport : NSObject <RCTBridgeModule>
@end
@implementation LabReport
RCT_EXPORT_MODULE()
RCT_EXPORT_METHOD(language:(NSString *)value resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) {
  NSUserDefaults *defaults = NSUserDefaults.standardUserDefaults;
  if ([value isEqualToString:@"en"] || [value isEqualToString:@"zh"]) {
    [defaults setObject:value forKey:@"demoLanguage"];
  }
  resolve([defaults stringForKey:@"demoLanguage"] ?: @"en");
}
RCT_EXPORT_METHOD(save:(NSString *)report resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) {
 dispatch_async(dispatch_get_main_queue(), ^{
   NSURL *file = [NSURL fileURLWithPath:[NSTemporaryDirectory() stringByAppendingPathComponent:[NSString stringWithFormat:@"OpenWalnutVoiceRing-RN-%@.json",NSUUID.UUID.UUIDString]]];
   NSError *error=nil;
   if (![report writeToURL:file atomically:YES encoding:NSUTF8StringEncoding error:&error]) { reject(@"SAVE",@"Save failed",error);return; }
   UIViewController *root=RCTPresentedViewController();
   UIActivityViewController *sheet=[[UIActivityViewController alloc] initWithActivityItems:@[file] applicationActivities:nil];
   sheet.popoverPresentationController.sourceView=root.view;
   [root presentViewController:sheet animated:YES completion:^{resolve(@YES);}];
 });
}
@end
@interface LabScene : UIResponder <UIWindowSceneDelegate>
@property(nonatomic,strong) UIWindow *window;
@end
@implementation LabScene
- (void)scene:(UIScene *)scene willConnectToSession:(UISceneSession *)session options:(UISceneConnectionOptions *)options {
 AppDelegate *app=(AppDelegate *)UIApplication.sharedApplication.delegate;
 self.window=app.window;
 self.window.windowScene=(UIWindowScene *)scene;
 [self.window makeKeyAndVisible];
}
@end
