Pod::Spec.new do |s|
  s.name           = 'ParentApproval'
  s.version        = '1.0.0'
  s.summary        = 'Asks a parent to approve a significant app change (PermissionKit)'
  s.license        = 'UNLICENSED'
  s.author         = 'GroundLearn'
  s.homepage       = 'https://groundlearn.com'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '6.0'
  s.source         = { path: '.' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  # Newer than the oldest iOS the app runs on: a normal link would stop the app opening there.
  s.weak_frameworks = 'PermissionKit'

  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.swift'
end
