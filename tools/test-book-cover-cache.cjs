#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');

(async () => {
  // Unit-only API/FS doubles: no credentials, network or real cache writes.
  const fixture = [{title:'empty',isbn:'9788937460050'}, {title:'complete'}];
  const initial = {empty:{image:''}, complete:{image:'https://example.test/existing.jpg'}};
  let written, calls = 0;
  const fakeFs = {
    existsSync:()=>true,
    readFileSync:file=>file.endsWith('books.js') ? 'window.SiteData={books:'+JSON.stringify(fixture)+'};' : JSON.stringify(initial),
    writeFileSync:(_file,text)=>{written=JSON.parse(text);}
  };
  await vm.runInNewContext(fs.readFileSync(path.join(__dirname,'fetch-books.cjs'),'utf8'), {
    require:name=>name==='fs'?fakeFs:require(name), __dirname,
    process:{env:{KAKAO_REST_API_KEY:'unit-test-placeholder'},argv:[],exit:code=>{throw Error('exit '+code);}},
    console:{log:()=>{},error:message=>{throw Error(message);}},
    fetch:async()=>{calls++;return {ok:true,json:async()=>({documents:[{isbn:'9788937460050',thumbnail:'https://example.test/new.jpg',url:'https://example.test/book',datetime:'1998-08-05'}]})};}
  });
  assert.equal(calls,1,'empty cached image must be retried without --force');
  assert.equal(written.empty.image,'https://example.test/new.jpg');
  assert.deepEqual(written.complete,initial.complete,'complete cache must remain untouched');
  const ctx={window:{SiteData:{}}};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root,'data/books.js'),'utf8'),ctx);
  const metadata=JSON.parse(fs.readFileSync(path.join(root,'data/books.meta.json'),'utf8'));
  for(const book of ctx.window.SiteData.books) {
    assert(metadata[book.title]?.image?.trim(),book.title+': cover URL missing');
    assert.equal(new URL(metadata[book.title].image).protocol,'https:',book.title+': HTTPS cover required');
  }
  console.log('Book covers PASS: empty-cache retry, complete-cache preservation, every registered book has an HTTPS image URL. Network decoding requires browser verification.');
})().catch(error=>{console.error(error);process.exitCode=1;});
