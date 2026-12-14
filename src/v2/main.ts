import {D} from './domain/model'
import {validate} from './content'
validate(D)
document.documentElement.lang=new URLSearchParams(location.search).get('lang')==='en'?'en':'ru'
