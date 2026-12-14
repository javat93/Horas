const {defineConfig}=require('@playwright/test');
// Opt-in local audit only. No private data is stored in this repository or uploaded to CI.
module.exports=defineConfig({testDir:'./e2e',testMatch:'personal-report-snapshot.spec.cjs',workers:1,retries:0,timeout:60000,use:{baseURL:'http://localhost:3019',viewport:{width:412,height:915},trace:'off',launchOptions:process.env.PERCU_LOCAL_CHROME?{executablePath:process.env.PERCU_LOCAL_CHROME}:{}}});
