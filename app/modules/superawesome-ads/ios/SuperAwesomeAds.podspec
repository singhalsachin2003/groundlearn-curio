# Curio Island: SuperAwesome (AwesomeAds), the backup kids-safe ad network on iPhone and iPad, asked when Kidoz has
# no ad. SuperAwesome ships its iOS SDK only through Swift Package Manager (10.x), which an Expo module cannot use, so
# the SDK's own prebuilt framework is kept here: SuperAwesome.xcframework 10.2.6, unpacked from
# https://aa-sdk.s3.eu-west-1.amazonaws.com/ios_repo/SuperAwesome/10.2.6/SuperAwesome.xcframework.zip
# (SHA-256 4beda09c07704a8d6002ca4474fa68150c05de5ff42568314bb9d8c3f7ccde8e, the checksum in SuperAwesome's
# Package.swift at github.com/superawesome-org/sa-mobile-sdk-ios-spm). It is a self-contained dynamic framework with
# its own privacy manifest. To update: download the new zip, check it against that Package.swift, replace the folder.
Pod::Spec.new do |s|
  s.name           = 'SuperAwesomeAds'
  s.version        = '1.0.0'
  s.summary        = 'SuperAwesome interstitial and rewarded video ads for Curio Island'
  s.description    = 'A small Expo module around the SuperAwesome (AwesomeAds) iOS SDK, used by Curio Island when Kidoz has no ad.'
  s.author         = 'GroundLearn'
  s.homepage       = 'https://groundlearn.com/'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.vendored_frameworks = 'SuperAwesome.xcframework'

  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  # Only this module's own Swift file: the framework folder has headers of its own that must not be compiled again.
  s.source_files = 'SuperAwesomeAdsModule.swift'
end
