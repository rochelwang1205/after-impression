// 網頁的程式是一般的 <script>，沒有匯出。這裡照頁面的順序在同一個環境裡執行，再取出要測的東西。
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

export const root = new URL('../', import.meta.url);
export const read = path => readFileSync(new URL(path, root), 'utf8');
export const load = (files, names) => vm.runInThisContext(`(() => {${files.map(read).join('\n')}\nreturn {${names}}})()`);
