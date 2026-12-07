/* eslint-disable @typescript-eslint/no-require-imports */
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {toolForPath,toolButton,toolShare}=require("../../lib/seo/toolShare.ts");

test("tool shares use the public page title and never include the selected book",()=>{
  for(const [key,tool] of Object.entries(toolShare)){
    const path=new URL(tool.path+"?book=private#data","https://openaa.com").pathname;
    const button=toolButton(key);
    assert.deepEqual(toolForPath(path+"/"),tool);
    assert.equal(button.path,path);
    assert.equal(button.title,tool.title);
    assert.equal(button.text,tool.description);
  }
  assert.equal(toolForPath("/profile/ledger").title,"生活收支账本");
  assert.equal(toolForPath("/profile/ledger/guide").title,"生活收支账本使用说明");
  assert.equal(toolForPath("/profile"),undefined);
});
