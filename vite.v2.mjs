import {defineConfig} from 'vite'
import {gardenArt} from './tools/v2-public.mjs'
import {resolve} from 'node:path'
export default defineConfig(({mode,command})=>{
  const host=command==='build'&&['basic','crazy','yandex'].includes(mode)?mode:'local'
  return {root:resolve('src/v2'),base:'./',publicDir:resolve('public/art/v2'),
    define:{__WG_V2_HOST__:JSON.stringify(host)},
    build:{copyPublicDir:false,outDir:resolve('dist-v2',host),emptyOutDir:true,assetsInlineLimit:0,cssCodeSplit:false,
      chunkSizeWarningLimit:1700,modulePreload:false,rollupOptions:{output:{format:'iife',inlineDynamicImports:true}}},
    plugins:[gardenArt(),{name:'offline-entry',apply:'build',transformIndexHtml:{order:'post',handler:html=>
      html.replace('<script type="module" crossorigin','<script defer').replace('<link rel="stylesheet" crossorigin','<link rel="stylesheet"')}}]
  }
})
