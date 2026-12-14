const {defineConfig}=require('@playwright/test');
module.exports=defineConfig({
 testDir:'./e2e',testMatch:'personal-reports.spec.cjs',workers:1,retries:0,timeout:30000,
 use:{baseURL:'http://localhost:3018',trace:'retain-on-failure',launchOptions:process.env.PERCU_LOCAL_CHROME?{executablePath:process.env.PERCU_LOCAL_CHROME}:{}},
 projects:[{name:'mobile-320',use:{viewport:{width:320,height:568}}},{name:'xiaomi-412',use:{viewport:{width:412,height:915}}},{name:'tablet-768',use:{viewport:{width:768,height:1024}}},{name:'desktop-1280',use:{viewport:{width:1280,height:800}}}],
 webServer:{command:'node sandbox/preview-production.cjs',env:{HORAS_PREVIEW_PORT:'3018'},url:'http://localhost:3018',reuseExistingServer:false,timeout:30000}
});
