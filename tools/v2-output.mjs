import pkg from '../package.json' with {type:'json'}
import {fileURLToPath} from 'node:url'

// Each candidate keeps its own builds and QA captures.
export const release=pkg.version.replace(/^.*-rc\.(\d+)$/,'RC$1')
export const releaseDir=fileURLToPath(new URL('../../WonderGardenV2/'+release+'/',import.meta.url))
