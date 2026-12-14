import {defineConfig} from 'vite'
export default defineConfig(({mode})=>({
  base:'./', publicDir:'garden-art',
  define:{__GARDEN_HOST__:JSON.stringify(['crazy','yandex','basic'].includes(mode)?mode:'local')},
  build:{cssCodeSplit:false,modulePreload:false,assetsInlineLimit:0,rollupOptions:{output:{format:'iife',inlineDynamicImports:true}}},
  plugins:[{name:'portable-garden',apply:'build',transformIndexHtml:{order:'post',handler:html=>
    html.replace('<script type="module" crossorigin','<script defer').replace('<link rel="stylesheet" crossorigin','<link rel="stylesheet"')}}]
}))
