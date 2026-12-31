var SomotPnlMatrix=(()=>{var km=Object.create;var xa=Object.defineProperty;var Gm=Object.getOwnPropertyDescriptor;var qm=Object.getOwnPropertyNames;var jm=Object.getPrototypeOf,Ym=Object.prototype.hasOwnProperty;var gn=(e,t)=>()=>(t||e((t={exports:{}}).exports,t),t.exports),Qm=(e,t)=>{for(var n in t)xa(e,n,{get:t[n],enumerable:!0})},gc=(e,t,n,l)=>{if(t&&typeof t=="object"||typeof t=="function")for(let i of qm(t))!Ym.call(e,i)&&i!==n&&xa(e,i,{get:()=>t[i],enumerable:!(l=Gm(t,i))||l.enumerable});return e};var bl=(e,t,n)=>(n=e!=null?km(jm(e)):{},gc(t||!e||!e.__esModule?xa(n,"default",{value:e,enumerable:!0}):n,e)),Xm=e=>gc(xa({},"__esModule",{value:!0}),e);var wc=gn(V=>{"use strict";var fo=Symbol.for("react.transitional.element"),$m=Symbol.for("react.portal"),Zm=Symbol.for("react.fragment"),Km=Symbol.for("react.strict_mode"),Jm=Symbol.for("react.profiler"),Wm=Symbol.for("react.consumer"),Pm=Symbol.for("react.context"),Im=Symbol.for("react.forward_ref"),e0=Symbol.for("react.suspense"),t0=Symbol.for("react.memo"),bc=Symbol.for("react.lazy"),n0=Symbol.for("react.activity"),mc=Symbol.iterator;function l0(e){return e===null||typeof e!="object"?null:(e=mc&&e[mc]||e["@@iterator"],typeof e=="function"?e:null)}var Sc={isMounted:function(){return!1},enqueueForceUpdate:function(){},enqueueReplaceState:function(){},enqueueSetState:function(){}},xc=Object.assign,Cc={};function xl(e,t,n){this.props=e,this.context=t,this.refs=Cc,this.updater=n||Sc}xl.prototype.isReactComponent={};xl.prototype.setState=function(e,t){if(typeof e!="object"&&typeof e!="function"&&e!=null)throw Error("takes an object of state variables to update or a function which returns an object of state variables.");this.updater.enqueueSetState(this,e,t,"setState")};xl.prototype.forceUpdate=function(e){this.updater.enqueueForceUpdate(this,e,"forceUpdate")};function _c(){}_c.prototype=xl.prototype;function po(e,t,n){this.props=e,this.context=t,this.refs=Cc,this.updater=n||Sc}var go=po.prototype=new _c;go.constructor=po;xc(go,xl.prototype);go.isPureReactComponent=!0;var hc=Array.isArray;function co(){}var ie={H:null,A:null,T:null,S:null},Ec=Object.prototype.hasOwnProperty;function mo(e,t,n){var l=n.ref;return{$$typeof:fo,type:e,key:t,ref:l!==void 0?l:null,props:n}}function i0(e,t){return mo(e.type,t,e.props)}function ho(e){return typeof e=="object"&&e!==null&&e.$$typeof===fo}function a0(e){var t={"=":"=0",":":"=2"};return"$"+e.replace(/[=:]/g,function(n){return t[n]})}var vc=/\/+/g;function ro(e,t){return typeof e=="object"&&e!==null&&e.key!=null?a0(""+e.key):t.toString(36)}function u0(e){switch(e.status){case"fulfilled":return e.value;case"rejected":throw e.reason;default:switch(typeof e.status=="string"?e.then(co,co):(e.status="pending",e.then(function(t){e.status==="pending"&&(e.status="fulfilled",e.value=t)},function(t){e.status==="pending"&&(e.status="rejected",e.reason=t)})),e.status){case"fulfilled":return e.value;case"rejected":throw e.reason}}throw e}function Sl(e,t,n,l,i){var a=typeof e;(a==="undefined"||a==="boolean")&&(e=null);var u=!1;if(e===null)u=!0;else switch(a){case"bigint":case"string":case"number":u=!0;break;case"object":switch(e.$$typeof){case fo:case $m:u=!0;break;case bc:return u=e._init,Sl(u(e._payload),t,n,l,i)}}if(u)return i=i(e),u=l===""?"."+ro(e,0):l,hc(i)?(n="",u!=null&&(n=u.replace(vc,"$&/")+"/"),Sl(i,t,n,"",function(r){return r})):i!=null&&(ho(i)&&(i=i0(i,n+(i.key==null||e&&e.key===i.key?"":(""+i.key).replace(vc,"$&/")+"/")+u)),t.push(i)),1;u=0;var o=l===""?".":l+":";if(hc(e))for(var s=0;s<e.length;s++)l=e[s],a=o+ro(l,s),u+=Sl(l,t,n,a,i);else if(s=l0(e),typeof s=="function")for(e=s.call(e),s=0;!(l=e.next()).done;)l=l.value,a=o+ro(l,s++),u+=Sl(l,t,n,a,i);else if(a==="object"){if(typeof e.then=="function")return Sl(u0(e),t,n,l,i);throw t=String(e),Error("Objects are not valid as a React child (found: "+(t==="[object Object]"?"object with keys {"+Object.keys(e).join(", ")+"}":t)+"). If you meant to render a collection of children, use an array instead.")}return u}function Ca(e,t,n){if(e==null)return e;var l=[],i=0;return Sl(e,l,"","",function(a){return t.call(n,a,i++)}),l}function o0(e){if(e._status===-1){var t=e._result;t=t(),t.then(function(n){(e._status===0||e._status===-1)&&(e._status=1,e._result=n)},function(n){(e._status===0||e._status===-1)&&(e._status=2,e._result=n)}),e._status===-1&&(e._status=0,e._result=t)}if(e._status===1)return e._result.default;throw e._result}var yc=typeof reportError=="function"?reportError:function(e){if(typeof window=="object"&&typeof window.ErrorEvent=="function"){var t=new window.ErrorEvent("error",{bubbles:!0,cancelable:!0,message:typeof e=="object"&&e!==null&&typeof e.message=="string"?String(e.message):String(e),error:e});if(!window.dispatchEvent(t))return}else if(typeof process=="object"&&typeof process.emit=="function"){process.emit("uncaughtException",e);return}console.error(e)},s0={map:Ca,forEach:function(e,t,n){Ca(e,function(){t.apply(this,arguments)},n)},count:function(e){var t=0;return Ca(e,function(){t++}),t},toArray:function(e){return Ca(e,function(t){return t})||[]},only:function(e){if(!ho(e))throw Error("React.Children.only expected to receive a single React element child.");return e}};V.Activity=n0;V.Children=s0;V.Component=xl;V.Fragment=Zm;V.Profiler=Jm;V.PureComponent=po;V.StrictMode=Km;V.Suspense=e0;V.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE=ie;V.__COMPILER_RUNTIME={__proto__:null,c:function(e){return ie.H.useMemoCache(e)}};V.cache=function(e){return function(){return e.apply(null,arguments)}};V.cacheSignal=function(){return null};V.cloneElement=function(e,t,n){if(e==null)throw Error("The argument must be a React element, but you passed "+e+".");var l=xc({},e.props),i=e.key;if(t!=null)for(a in t.key!==void 0&&(i=""+t.key),t)!Ec.call(t,a)||a==="key"||a==="__self"||a==="__source"||a==="ref"&&t.ref===void 0||(l[a]=t[a]);var a=arguments.length-2;if(a===1)l.children=n;else if(1<a){for(var u=Array(a),o=0;o<a;o++)u[o]=arguments[o+2];l.children=u}return mo(e.type,i,l)};V.createContext=function(e){return e={$$typeof:Pm,_currentValue:e,_currentValue2:e,_threadCount:0,Provider:null,Consumer:null},e.Provider=e,e.Consumer={$$typeof:Wm,_context:e},e};V.createElement=function(e,t,n){var l,i={},a=null;if(t!=null)for(l in t.key!==void 0&&(a=""+t.key),t)Ec.call(t,l)&&l!=="key"&&l!=="__self"&&l!=="__source"&&(i[l]=t[l]);var u=arguments.length-2;if(u===1)i.children=n;else if(1<u){for(var o=Array(u),s=0;s<u;s++)o[s]=arguments[s+2];i.children=o}if(e&&e.defaultProps)for(l in u=e.defaultProps,u)i[l]===void 0&&(i[l]=u[l]);return mo(e,a,i)};V.createRef=function(){return{current:null}};V.forwardRef=function(e){return{$$typeof:Im,render:e}};V.isValidElement=ho;V.lazy=function(e){return{$$typeof:bc,_payload:{_status:-1,_result:e},_init:o0}};V.memo=function(e,t){return{$$typeof:t0,type:e,compare:t===void 0?null:t}};V.startTransition=function(e){var t=ie.T,n={};ie.T=n;try{var l=e(),i=ie.S;i!==null&&i(n,l),typeof l=="object"&&l!==null&&typeof l.then=="function"&&l.then(co,yc)}catch(a){yc(a)}finally{t!==null&&n.types!==null&&(t.types=n.types),ie.T=t}};V.unstable_useCacheRefresh=function(){return ie.H.useCacheRefresh()};V.use=function(e){return ie.H.use(e)};V.useActionState=function(e,t,n){return ie.H.useActionState(e,t,n)};V.useCallback=function(e,t){return ie.H.useCallback(e,t)};V.useContext=function(e){return ie.H.useContext(e)};V.useDebugValue=function(){};V.useDeferredValue=function(e,t){return ie.H.useDeferredValue(e,t)};V.useEffect=function(e,t){return ie.H.useEffect(e,t)};V.useEffectEvent=function(e){return ie.H.useEffectEvent(e)};V.useId=function(){return ie.H.useId()};V.useImperativeHandle=function(e,t,n){return ie.H.useImperativeHandle(e,t,n)};V.useInsertionEffect=function(e,t){return ie.H.useInsertionEffect(e,t)};V.useLayoutEffect=function(e,t){return ie.H.useLayoutEffect(e,t)};V.useMemo=function(e,t){return ie.H.useMemo(e,t)};V.useOptimistic=function(e,t){return ie.H.useOptimistic(e,t)};V.useReducer=function(e,t,n){return ie.H.useReducer(e,t,n)};V.useRef=function(e){return ie.H.useRef(e)};V.useState=function(e){return ie.H.useState(e)};V.useSyncExternalStore=function(e,t,n){return ie.H.useSyncExternalStore(e,t,n)};V.useTransition=function(){return ie.H.useTransition()};V.version="19.2.0"});var mn=gn((Lv,Mc)=>{"use strict";Mc.exports=wc()});var Rc=gn(ce=>{"use strict";function So(e,t){var n=e.length;e.push(t);e:for(;0<n;){var l=n-1>>>1,i=e[l];if(0<_a(i,t))e[l]=t,e[n]=i,n=l;else break e}}function Bt(e){return e.length===0?null:e[0]}function wa(e){if(e.length===0)return null;var t=e[0],n=e.pop();if(n!==t){e[0]=n;e:for(var l=0,i=e.length,a=i>>>1;l<a;){var u=2*(l+1)-1,o=e[u],s=u+1,r=e[s];if(0>_a(o,n))s<i&&0>_a(r,o)?(e[l]=r,e[s]=n,l=s):(e[l]=o,e[u]=n,l=u);else if(s<i&&0>_a(r,n))e[l]=r,e[s]=n,l=s;else break e}}return t}function _a(e,t){var n=e.sortIndex-t.sortIndex;return n!==0?n:e.id-t.id}ce.unstable_now=void 0;typeof performance=="object"&&typeof performance.now=="function"?(zc=performance,ce.unstable_now=function(){return zc.now()}):(vo=Date,Ac=vo.now(),ce.unstable_now=function(){return vo.now()-Ac});var zc,vo,Ac,qt=[],hn=[],r0=1,mt=null,Ve=3,xo=!1,pi=!1,gi=!1,Co=!1,Fc=typeof setTimeout=="function"?setTimeout:null,Nc=typeof clearTimeout=="function"?clearTimeout:null,Dc=typeof setImmediate<"u"?setImmediate:null;function Ea(e){for(var t=Bt(hn);t!==null;){if(t.callback===null)wa(hn);else if(t.startTime<=e)wa(hn),t.sortIndex=t.expirationTime,So(qt,t);else break;t=Bt(hn)}}function _o(e){if(gi=!1,Ea(e),!pi)if(Bt(qt)!==null)pi=!0,_l||(_l=!0,Cl());else{var t=Bt(hn);t!==null&&Eo(_o,t.startTime-e)}}var _l=!1,mi=-1,Oc=5,Bc=-1;function Hc(){return Co?!0:!(ce.unstable_now()-Bc<Oc)}function yo(){if(Co=!1,_l){var e=ce.unstable_now();Bc=e;var t=!0;try{e:{pi=!1,gi&&(gi=!1,Nc(mi),mi=-1),xo=!0;var n=Ve;try{t:{for(Ea(e),mt=Bt(qt);mt!==null&&!(mt.expirationTime>e&&Hc());){var l=mt.callback;if(typeof l=="function"){mt.callback=null,Ve=mt.priorityLevel;var i=l(mt.expirationTime<=e);if(e=ce.unstable_now(),typeof i=="function"){mt.callback=i,Ea(e),t=!0;break t}mt===Bt(qt)&&wa(qt),Ea(e)}else wa(qt);mt=Bt(qt)}if(mt!==null)t=!0;else{var a=Bt(hn);a!==null&&Eo(_o,a.startTime-e),t=!1}}break e}finally{mt=null,Ve=n,xo=!1}t=void 0}}finally{t?Cl():_l=!1}}}var Cl;typeof Dc=="function"?Cl=function(){Dc(yo)}:typeof MessageChannel<"u"?(bo=new MessageChannel,Tc=bo.port2,bo.port1.onmessage=yo,Cl=function(){Tc.postMessage(null)}):Cl=function(){Fc(yo,0)};var bo,Tc;function Eo(e,t){mi=Fc(function(){e(ce.unstable_now())},t)}ce.unstable_IdlePriority=5;ce.unstable_ImmediatePriority=1;ce.unstable_LowPriority=4;ce.unstable_NormalPriority=3;ce.unstable_Profiling=null;ce.unstable_UserBlockingPriority=2;ce.unstable_cancelCallback=function(e){e.callback=null};ce.unstable_forceFrameRate=function(e){0>e||125<e?console.error("forceFrameRate takes a positive int between 0 and 125, forcing frame rates higher than 125 fps is not supported"):Oc=0<e?Math.floor(1e3/e):5};ce.unstable_getCurrentPriorityLevel=function(){return Ve};ce.unstable_next=function(e){switch(Ve){case 1:case 2:case 3:var t=3;break;default:t=Ve}var n=Ve;Ve=t;try{return e()}finally{Ve=n}};ce.unstable_requestPaint=function(){Co=!0};ce.unstable_runWithPriority=function(e,t){switch(e){case 1:case 2:case 3:case 4:case 5:break;default:e=3}var n=Ve;Ve=e;try{return t()}finally{Ve=n}};ce.unstable_scheduleCallback=function(e,t,n){var l=ce.unstable_now();switch(typeof n=="object"&&n!==null?(n=n.delay,n=typeof n=="number"&&0<n?l+n:l):n=l,e){case 1:var i=-1;break;case 2:i=250;break;case 5:i=1073741823;break;case 4:i=1e4;break;default:i=5e3}return i=n+i,e={id:r0++,callback:t,priorityLevel:e,startTime:n,expirationTime:i,sortIndex:-1},n>l?(e.sortIndex=n,So(hn,e),Bt(qt)===null&&e===Bt(hn)&&(gi?(Nc(mi),mi=-1):gi=!0,Eo(_o,n-l))):(e.sortIndex=i,So(qt,e),pi||xo||(pi=!0,_l||(_l=!0,Cl()))),e};ce.unstable_shouldYield=Hc;ce.unstable_wrapCallback=function(e){var t=Ve;return function(){var n=Ve;Ve=t;try{return e.apply(this,arguments)}finally{Ve=n}}}});var Vc=gn((Gv,Uc)=>{"use strict";Uc.exports=Rc()});var kc=gn(je=>{"use strict";var c0=mn();function Lc(e){var t="https://react.dev/errors/"+e;if(1<arguments.length){t+="?args[]="+encodeURIComponent(arguments[1]);for(var n=2;n<arguments.length;n++)t+="&args[]="+encodeURIComponent(arguments[n])}return"Minified React error #"+e+"; visit "+t+" for the full message or use the non-minified dev environment for full errors and additional helpful warnings."}function vn(){}var qe={d:{f:vn,r:function(){throw Error(Lc(522))},D:vn,C:vn,L:vn,m:vn,X:vn,S:vn,M:vn},p:0,findDOMNode:null},f0=Symbol.for("react.portal");function d0(e,t,n){var l=3<arguments.length&&arguments[3]!==void 0?arguments[3]:null;return{$$typeof:f0,key:l==null?null:""+l,children:e,containerInfo:t,implementation:n}}var hi=c0.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;function Ma(e,t){if(e==="font")return"";if(typeof t=="string")return t==="use-credentials"?t:""}je.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE=qe;je.createPortal=function(e,t){var n=2<arguments.length&&arguments[2]!==void 0?arguments[2]:null;if(!t||t.nodeType!==1&&t.nodeType!==9&&t.nodeType!==11)throw Error(Lc(299));return d0(e,t,null,n)};je.flushSync=function(e){var t=hi.T,n=qe.p;try{if(hi.T=null,qe.p=2,e)return e()}finally{hi.T=t,qe.p=n,qe.d.f()}};je.preconnect=function(e,t){typeof e=="string"&&(t?(t=t.crossOrigin,t=typeof t=="string"?t==="use-credentials"?t:"":void 0):t=null,qe.d.C(e,t))};je.prefetchDNS=function(e){typeof e=="string"&&qe.d.D(e)};je.preinit=function(e,t){if(typeof e=="string"&&t&&typeof t.as=="string"){var n=t.as,l=Ma(n,t.crossOrigin),i=typeof t.integrity=="string"?t.integrity:void 0,a=typeof t.fetchPriority=="string"?t.fetchPriority:void 0;n==="style"?qe.d.S(e,typeof t.precedence=="string"?t.precedence:void 0,{crossOrigin:l,integrity:i,fetchPriority:a}):n==="script"&&qe.d.X(e,{crossOrigin:l,integrity:i,fetchPriority:a,nonce:typeof t.nonce=="string"?t.nonce:void 0})}};je.preinitModule=function(e,t){if(typeof e=="string")if(typeof t=="object"&&t!==null){if(t.as==null||t.as==="script"){var n=Ma(t.as,t.crossOrigin);qe.d.M(e,{crossOrigin:n,integrity:typeof t.integrity=="string"?t.integrity:void 0,nonce:typeof t.nonce=="string"?t.nonce:void 0})}}else t==null&&qe.d.M(e)};je.preload=function(e,t){if(typeof e=="string"&&typeof t=="object"&&t!==null&&typeof t.as=="string"){var n=t.as,l=Ma(n,t.crossOrigin);qe.d.L(e,n,{crossOrigin:l,integrity:typeof t.integrity=="string"?t.integrity:void 0,nonce:typeof t.nonce=="string"?t.nonce:void 0,type:typeof t.type=="string"?t.type:void 0,fetchPriority:typeof t.fetchPriority=="string"?t.fetchPriority:void 0,referrerPolicy:typeof t.referrerPolicy=="string"?t.referrerPolicy:void 0,imageSrcSet:typeof t.imageSrcSet=="string"?t.imageSrcSet:void 0,imageSizes:typeof t.imageSizes=="string"?t.imageSizes:void 0,media:typeof t.media=="string"?t.media:void 0})}};je.preloadModule=function(e,t){if(typeof e=="string")if(t){var n=Ma(t.as,t.crossOrigin);qe.d.m(e,{as:typeof t.as=="string"&&t.as!=="script"?t.as:void 0,crossOrigin:n,integrity:typeof t.integrity=="string"?t.integrity:void 0})}else qe.d.m(e)};je.requestFormReset=function(e){qe.d.r(e)};je.unstable_batchedUpdates=function(e,t){return e(t)};je.useFormState=function(e,t,n){return hi.H.useFormState(e,t,n)};je.useFormStatus=function(){return hi.H.useHostTransitionStatus()};je.version="19.2.0"});var jc=gn((jv,qc)=>{"use strict";function Gc(){if(!(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__>"u"||typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE!="function"))try{__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(Gc)}catch(e){console.error(e)}}Gc(),qc.exports=kc()});var nm=gn(Wu=>{"use strict";var we=Vc(),hd=mn(),p0=jc();function C(e){var t="https://react.dev/errors/"+e;if(1<arguments.length){t+="?args[]="+encodeURIComponent(arguments[1]);for(var n=2;n<arguments.length;n++)t+="&args[]="+encodeURIComponent(arguments[n])}return"Minified React error #"+e+"; visit "+t+" for the full message or use the non-minified dev environment for full errors and additional helpful warnings."}function vd(e){return!(!e||e.nodeType!==1&&e.nodeType!==9&&e.nodeType!==11)}function na(e){var t=e,n=e;if(e.alternate)for(;t.return;)t=t.return;else{e=t;do t=e,(t.flags&4098)!==0&&(n=t.return),e=t.return;while(e)}return t.tag===3?n:null}function yd(e){if(e.tag===13){var t=e.memoizedState;if(t===null&&(e=e.alternate,e!==null&&(t=e.memoizedState)),t!==null)return t.dehydrated}return null}function bd(e){if(e.tag===31){var t=e.memoizedState;if(t===null&&(e=e.alternate,e!==null&&(t=e.memoizedState)),t!==null)return t.dehydrated}return null}function Yc(e){if(na(e)!==e)throw Error(C(188))}function g0(e){var t=e.alternate;if(!t){if(t=na(e),t===null)throw Error(C(188));return t!==e?null:e}for(var n=e,l=t;;){var i=n.return;if(i===null)break;var a=i.alternate;if(a===null){if(l=i.return,l!==null){n=l;continue}break}if(i.child===a.child){for(a=i.child;a;){if(a===n)return Yc(i),e;if(a===l)return Yc(i),t;a=a.sibling}throw Error(C(188))}if(n.return!==l.return)n=i,l=a;else{for(var u=!1,o=i.child;o;){if(o===n){u=!0,n=i,l=a;break}if(o===l){u=!0,l=i,n=a;break}o=o.sibling}if(!u){for(o=a.child;o;){if(o===n){u=!0,n=a,l=i;break}if(o===l){u=!0,l=a,n=i;break}o=o.sibling}if(!u)throw Error(C(189))}}if(n.alternate!==l)throw Error(C(190))}if(n.tag!==3)throw Error(C(188));return n.stateNode.current===n?e:t}function Sd(e){var t=e.tag;if(t===5||t===26||t===27||t===6)return e;for(e=e.child;e!==null;){if(t=Sd(e),t!==null)return t;e=e.sibling}return null}var oe=Object.assign,m0=Symbol.for("react.element"),za=Symbol.for("react.transitional.element"),Ei=Symbol.for("react.portal"),Dl=Symbol.for("react.fragment"),xd=Symbol.for("react.strict_mode"),is=Symbol.for("react.profiler"),Cd=Symbol.for("react.consumer"),Jt=Symbol.for("react.context"),Is=Symbol.for("react.forward_ref"),as=Symbol.for("react.suspense"),us=Symbol.for("react.suspense_list"),er=Symbol.for("react.memo"),yn=Symbol.for("react.lazy");Symbol.for("react.scope");var os=Symbol.for("react.activity");Symbol.for("react.legacy_hidden");Symbol.for("react.tracing_marker");var h0=Symbol.for("react.memo_cache_sentinel");Symbol.for("react.view_transition");var Qc=Symbol.iterator;function vi(e){return e===null||typeof e!="object"?null:(e=Qc&&e[Qc]||e["@@iterator"],typeof e=="function"?e:null)}var v0=Symbol.for("react.client.reference");function ss(e){if(e==null)return null;if(typeof e=="function")return e.$$typeof===v0?null:e.displayName||e.name||null;if(typeof e=="string")return e;switch(e){case Dl:return"Fragment";case is:return"Profiler";case xd:return"StrictMode";case as:return"Suspense";case us:return"SuspenseList";case os:return"Activity"}if(typeof e=="object")switch(e.$$typeof){case Ei:return"Portal";case Jt:return e.displayName||"Context";case Cd:return(e._context.displayName||"Context")+".Consumer";case Is:var t=e.render;return e=e.displayName,e||(e=t.displayName||t.name||"",e=e!==""?"ForwardRef("+e+")":"ForwardRef"),e;case er:return t=e.displayName||null,t!==null?t:ss(e.type)||"Memo";case yn:t=e._payload,e=e._init;try{return ss(e(t))}catch{}}return null}var wi=Array.isArray,B=hd.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE,Z=p0.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE,tl={pending:!1,data:null,method:null,action:null},rs=[],Tl=-1;function Lt(e){return{current:e}}function De(e){0>Tl||(e.current=rs[Tl],rs[Tl]=null,Tl--)}function te(e,t){Tl++,rs[Tl]=e.current,e.current=t}var Vt=Lt(null),qi=Lt(null),Dn=Lt(null),uu=Lt(null);function ou(e,t){switch(te(Dn,t),te(qi,e),te(Vt,null),t.nodeType){case 9:case 11:e=(e=t.documentElement)&&(e=e.namespaceURI)?If(e):0;break;default:if(e=t.tagName,t=t.namespaceURI)t=If(t),e=qg(t,e);else switch(e){case"svg":e=1;break;case"math":e=2;break;default:e=0}}De(Vt),te(Vt,e)}function Zl(){De(Vt),De(qi),De(Dn)}function cs(e){e.memoizedState!==null&&te(uu,e);var t=Vt.current,n=qg(t,e.type);t!==n&&(te(qi,e),te(Vt,n))}function su(e){qi.current===e&&(De(Vt),De(qi)),uu.current===e&&(De(uu),Ii._currentValue=tl)}var wo,Xc;function Wn(e){if(wo===void 0)try{throw Error()}catch(n){var t=n.stack.trim().match(/\n( *(at )?)/);wo=t&&t[1]||"",Xc=-1<n.stack.indexOf(`
    at`)?" (<anonymous>)":-1<n.stack.indexOf("@")?"@unknown:0:0":""}return`
`+wo+e+Xc}var Mo=!1;function zo(e,t){if(!e||Mo)return"";Mo=!0;var n=Error.prepareStackTrace;Error.prepareStackTrace=void 0;try{var l={DetermineComponentFrameRoot:function(){try{if(t){var v=function(){throw Error()};if(Object.defineProperty(v.prototype,"props",{set:function(){throw Error()}}),typeof Reflect=="object"&&Reflect.construct){try{Reflect.construct(v,[])}catch(c){var d=c}Reflect.construct(e,[],v)}else{try{v.call()}catch(c){d=c}e.call(v.prototype)}}else{try{throw Error()}catch(c){d=c}(v=e())&&typeof v.catch=="function"&&v.catch(function(){})}}catch(c){if(c&&d&&typeof c.stack=="string")return[c.stack,d.stack]}return[null,null]}};l.DetermineComponentFrameRoot.displayName="DetermineComponentFrameRoot";var i=Object.getOwnPropertyDescriptor(l.DetermineComponentFrameRoot,"name");i&&i.configurable&&Object.defineProperty(l.DetermineComponentFrameRoot,"name",{value:"DetermineComponentFrameRoot"});var a=l.DetermineComponentFrameRoot(),u=a[0],o=a[1];if(u&&o){var s=u.split(`
`),r=o.split(`
`);for(i=l=0;l<s.length&&!s[l].includes("DetermineComponentFrameRoot");)l++;for(;i<r.length&&!r[i].includes("DetermineComponentFrameRoot");)i++;if(l===s.length||i===r.length)for(l=s.length-1,i=r.length-1;1<=l&&0<=i&&s[l]!==r[i];)i--;for(;1<=l&&0<=i;l--,i--)if(s[l]!==r[i]){if(l!==1||i!==1)do if(l--,i--,0>i||s[l]!==r[i]){var m=`
`+s[l].replace(" at new "," at ");return e.displayName&&m.includes("<anonymous>")&&(m=m.replace("<anonymous>",e.displayName)),m}while(1<=l&&0<=i);break}}}finally{Mo=!1,Error.prepareStackTrace=n}return(n=e?e.displayName||e.name:"")?Wn(n):""}function y0(e,t){switch(e.tag){case 26:case 27:case 5:return Wn(e.type);case 16:return Wn("Lazy");case 13:return e.child!==t&&t!==null?Wn("Suspense Fallback"):Wn("Suspense");case 19:return Wn("SuspenseList");case 0:case 15:return zo(e.type,!1);case 11:return zo(e.type.render,!1);case 1:return zo(e.type,!0);case 31:return Wn("Activity");default:return""}}function $c(e){try{var t="",n=null;do t+=y0(e,n),n=e,e=e.return;while(e);return t}catch(l){return`
Error generating stack: `+l.message+`
`+l.stack}}var fs=Object.prototype.hasOwnProperty,tr=we.unstable_scheduleCallback,Ao=we.unstable_cancelCallback,b0=we.unstable_shouldYield,S0=we.unstable_requestPaint,ot=we.unstable_now,x0=we.unstable_getCurrentPriorityLevel,_d=we.unstable_ImmediatePriority,Ed=we.unstable_UserBlockingPriority,ru=we.unstable_NormalPriority,C0=we.unstable_LowPriority,wd=we.unstable_IdlePriority,_0=we.log,E0=we.unstable_setDisableYieldValue,la=null,st=null;function En(e){if(typeof _0=="function"&&E0(e),st&&typeof st.setStrictMode=="function")try{st.setStrictMode(la,e)}catch{}}var rt=Math.clz32?Math.clz32:z0,w0=Math.log,M0=Math.LN2;function z0(e){return e>>>=0,e===0?32:31-(w0(e)/M0|0)|0}var Aa=256,Da=262144,Ta=4194304;function Pn(e){var t=e&42;if(t!==0)return t;switch(e&-e){case 1:return 1;case 2:return 2;case 4:return 4;case 8:return 8;case 16:return 16;case 32:return 32;case 64:return 64;case 128:return 128;case 256:case 512:case 1024:case 2048:case 4096:case 8192:case 16384:case 32768:case 65536:case 131072:return e&261888;case 262144:case 524288:case 1048576:case 2097152:return e&3932160;case 4194304:case 8388608:case 16777216:case 33554432:return e&62914560;case 67108864:return 67108864;case 134217728:return 134217728;case 268435456:return 268435456;case 536870912:return 536870912;case 1073741824:return 0;default:return e}}function Hu(e,t,n){var l=e.pendingLanes;if(l===0)return 0;var i=0,a=e.suspendedLanes,u=e.pingedLanes;e=e.warmLanes;var o=l&134217727;return o!==0?(l=o&~a,l!==0?i=Pn(l):(u&=o,u!==0?i=Pn(u):n||(n=o&~e,n!==0&&(i=Pn(n))))):(o=l&~a,o!==0?i=Pn(o):u!==0?i=Pn(u):n||(n=l&~e,n!==0&&(i=Pn(n)))),i===0?0:t!==0&&t!==i&&(t&a)===0&&(a=i&-i,n=t&-t,a>=n||a===32&&(n&4194048)!==0)?t:i}function ia(e,t){return(e.pendingLanes&~(e.suspendedLanes&~e.pingedLanes)&t)===0}function A0(e,t){switch(e){case 1:case 2:case 4:case 8:case 64:return t+250;case 16:case 32:case 128:case 256:case 512:case 1024:case 2048:case 4096:case 8192:case 16384:case 32768:case 65536:case 131072:case 262144:case 524288:case 1048576:case 2097152:return t+5e3;case 4194304:case 8388608:case 16777216:case 33554432:return-1;case 67108864:case 134217728:case 268435456:case 536870912:case 1073741824:return-1;default:return-1}}function Md(){var e=Ta;return Ta<<=1,(Ta&62914560)===0&&(Ta=4194304),e}function Do(e){for(var t=[],n=0;31>n;n++)t.push(e);return t}function aa(e,t){e.pendingLanes|=t,t!==268435456&&(e.suspendedLanes=0,e.pingedLanes=0,e.warmLanes=0)}function D0(e,t,n,l,i,a){var u=e.pendingLanes;e.pendingLanes=n,e.suspendedLanes=0,e.pingedLanes=0,e.warmLanes=0,e.expiredLanes&=n,e.entangledLanes&=n,e.errorRecoveryDisabledLanes&=n,e.shellSuspendCounter=0;var o=e.entanglements,s=e.expirationTimes,r=e.hiddenUpdates;for(n=u&~n;0<n;){var m=31-rt(n),v=1<<m;o[m]=0,s[m]=-1;var d=r[m];if(d!==null)for(r[m]=null,m=0;m<d.length;m++){var c=d[m];c!==null&&(c.lane&=-536870913)}n&=~v}l!==0&&zd(e,l,0),a!==0&&i===0&&e.tag!==0&&(e.suspendedLanes|=a&~(u&~t))}function zd(e,t,n){e.pendingLanes|=t,e.suspendedLanes&=~t;var l=31-rt(t);e.entangledLanes|=t,e.entanglements[l]=e.entanglements[l]|1073741824|n&261930}function Ad(e,t){var n=e.entangledLanes|=t;for(e=e.entanglements;n;){var l=31-rt(n),i=1<<l;i&t|e[l]&t&&(e[l]|=t),n&=~i}}function Dd(e,t){var n=t&-t;return n=(n&42)!==0?1:nr(n),(n&(e.suspendedLanes|t))!==0?0:n}function nr(e){switch(e){case 2:e=1;break;case 8:e=4;break;case 32:e=16;break;case 256:case 512:case 1024:case 2048:case 4096:case 8192:case 16384:case 32768:case 65536:case 131072:case 262144:case 524288:case 1048576:case 2097152:case 4194304:case 8388608:case 16777216:case 33554432:e=128;break;case 268435456:e=134217728;break;default:e=0}return e}function lr(e){return e&=-e,2<e?8<e?(e&134217727)!==0?32:268435456:8:2}function Td(){var e=Z.p;return e!==0?e:(e=window.event,e===void 0?32:Ig(e.type))}function Zc(e,t){var n=Z.p;try{return Z.p=e,t()}finally{Z.p=n}}var qn=Math.random().toString(36).slice(2),Oe="__reactFiber$"+qn,We="__reactProps$"+qn,ai="__reactContainer$"+qn,ds="__reactEvents$"+qn,T0="__reactListeners$"+qn,F0="__reactHandles$"+qn,Kc="__reactResources$"+qn,ua="__reactMarker$"+qn;function ir(e){delete e[Oe],delete e[We],delete e[ds],delete e[T0],delete e[F0]}function Fl(e){var t=e[Oe];if(t)return t;for(var n=e.parentNode;n;){if(t=n[ai]||n[Oe]){if(n=t.alternate,t.child!==null||n!==null&&n.child!==null)for(e=id(e);e!==null;){if(n=e[Oe])return n;e=id(e)}return t}e=n,n=e.parentNode}return null}function ui(e){if(e=e[Oe]||e[ai]){var t=e.tag;if(t===5||t===6||t===13||t===31||t===26||t===27||t===3)return e}return null}function Mi(e){var t=e.tag;if(t===5||t===26||t===27||t===6)return e.stateNode;throw Error(C(33))}function Gl(e){var t=e[Kc];return t||(t=e[Kc]={hoistableStyles:new Map,hoistableScripts:new Map}),t}function Ae(e){e[ua]=!0}var Fd=new Set,Nd={};function fl(e,t){Kl(e,t),Kl(e+"Capture",t)}function Kl(e,t){for(Nd[e]=t,e=0;e<t.length;e++)Fd.add(t[e])}var N0=RegExp("^[:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD][:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD\\-.0-9\\u00B7\\u0300-\\u036F\\u203F-\\u2040]*$"),Jc={},Wc={};function O0(e){return fs.call(Wc,e)?!0:fs.call(Jc,e)?!1:N0.test(e)?Wc[e]=!0:(Jc[e]=!0,!1)}function Qa(e,t,n){if(O0(t))if(n===null)e.removeAttribute(t);else{switch(typeof n){case"undefined":case"function":case"symbol":e.removeAttribute(t);return;case"boolean":var l=t.toLowerCase().slice(0,5);if(l!=="data-"&&l!=="aria-"){e.removeAttribute(t);return}}e.setAttribute(t,""+n)}}function Fa(e,t,n){if(n===null)e.removeAttribute(t);else{switch(typeof n){case"undefined":case"function":case"symbol":case"boolean":e.removeAttribute(t);return}e.setAttribute(t,""+n)}}function jt(e,t,n,l){if(l===null)e.removeAttribute(n);else{switch(typeof l){case"undefined":case"function":case"symbol":case"boolean":e.removeAttribute(n);return}e.setAttributeNS(t,n,""+l)}}function vt(e){switch(typeof e){case"bigint":case"boolean":case"number":case"string":case"undefined":return e;case"object":return e;default:return""}}function Od(e){var t=e.type;return(e=e.nodeName)&&e.toLowerCase()==="input"&&(t==="checkbox"||t==="radio")}function B0(e,t,n){var l=Object.getOwnPropertyDescriptor(e.constructor.prototype,t);if(!e.hasOwnProperty(t)&&typeof l<"u"&&typeof l.get=="function"&&typeof l.set=="function"){var i=l.get,a=l.set;return Object.defineProperty(e,t,{configurable:!0,get:function(){return i.call(this)},set:function(u){n=""+u,a.call(this,u)}}),Object.defineProperty(e,t,{enumerable:l.enumerable}),{getValue:function(){return n},setValue:function(u){n=""+u},stopTracking:function(){e._valueTracker=null,delete e[t]}}}}function ps(e){if(!e._valueTracker){var t=Od(e)?"checked":"value";e._valueTracker=B0(e,t,""+e[t])}}function Bd(e){if(!e)return!1;var t=e._valueTracker;if(!t)return!0;var n=t.getValue(),l="";return e&&(l=Od(e)?e.checked?"true":"false":e.value),e=l,e!==n?(t.setValue(e),!0):!1}function cu(e){if(e=e||(typeof document<"u"?document:void 0),typeof e>"u")return null;try{return e.activeElement||e.body}catch{return e.body}}var H0=/[\n"\\]/g;function St(e){return e.replace(H0,function(t){return"\\"+t.charCodeAt(0).toString(16)+" "})}function gs(e,t,n,l,i,a,u,o){e.name="",u!=null&&typeof u!="function"&&typeof u!="symbol"&&typeof u!="boolean"?e.type=u:e.removeAttribute("type"),t!=null?u==="number"?(t===0&&e.value===""||e.value!=t)&&(e.value=""+vt(t)):e.value!==""+vt(t)&&(e.value=""+vt(t)):u!=="submit"&&u!=="reset"||e.removeAttribute("value"),t!=null?ms(e,u,vt(t)):n!=null?ms(e,u,vt(n)):l!=null&&e.removeAttribute("value"),i==null&&a!=null&&(e.defaultChecked=!!a),i!=null&&(e.checked=i&&typeof i!="function"&&typeof i!="symbol"),o!=null&&typeof o!="function"&&typeof o!="symbol"&&typeof o!="boolean"?e.name=""+vt(o):e.removeAttribute("name")}function Hd(e,t,n,l,i,a,u,o){if(a!=null&&typeof a!="function"&&typeof a!="symbol"&&typeof a!="boolean"&&(e.type=a),t!=null||n!=null){if(!(a!=="submit"&&a!=="reset"||t!=null)){ps(e);return}n=n!=null?""+vt(n):"",t=t!=null?""+vt(t):n,o||t===e.value||(e.value=t),e.defaultValue=t}l=l??i,l=typeof l!="function"&&typeof l!="symbol"&&!!l,e.checked=o?e.checked:!!l,e.defaultChecked=!!l,u!=null&&typeof u!="function"&&typeof u!="symbol"&&typeof u!="boolean"&&(e.name=u),ps(e)}function ms(e,t,n){t==="number"&&cu(e.ownerDocument)===e||e.defaultValue===""+n||(e.defaultValue=""+n)}function ql(e,t,n,l){if(e=e.options,t){t={};for(var i=0;i<n.length;i++)t["$"+n[i]]=!0;for(n=0;n<e.length;n++)i=t.hasOwnProperty("$"+e[n].value),e[n].selected!==i&&(e[n].selected=i),i&&l&&(e[n].defaultSelected=!0)}else{for(n=""+vt(n),t=null,i=0;i<e.length;i++){if(e[i].value===n){e[i].selected=!0,l&&(e[i].defaultSelected=!0);return}t!==null||e[i].disabled||(t=e[i])}t!==null&&(t.selected=!0)}}function Rd(e,t,n){if(t!=null&&(t=""+vt(t),t!==e.value&&(e.value=t),n==null)){e.defaultValue!==t&&(e.defaultValue=t);return}e.defaultValue=n!=null?""+vt(n):""}function Ud(e,t,n,l){if(t==null){if(l!=null){if(n!=null)throw Error(C(92));if(wi(l)){if(1<l.length)throw Error(C(93));l=l[0]}n=l}n==null&&(n=""),t=n}n=vt(t),e.defaultValue=n,l=e.textContent,l===n&&l!==""&&l!==null&&(e.value=l),ps(e)}function Jl(e,t){if(t){var n=e.firstChild;if(n&&n===e.lastChild&&n.nodeType===3){n.nodeValue=t;return}}e.textContent=t}var R0=new Set("animationIterationCount aspectRatio borderImageOutset borderImageSlice borderImageWidth boxFlex boxFlexGroup boxOrdinalGroup columnCount columns flex flexGrow flexPositive flexShrink flexNegative flexOrder gridArea gridRow gridRowEnd gridRowSpan gridRowStart gridColumn gridColumnEnd gridColumnSpan gridColumnStart fontWeight lineClamp lineHeight opacity order orphans scale tabSize widows zIndex zoom fillOpacity floodOpacity stopOpacity strokeDasharray strokeDashoffset strokeMiterlimit strokeOpacity strokeWidth MozAnimationIterationCount MozBoxFlex MozBoxFlexGroup MozLineClamp msAnimationIterationCount msFlex msZoom msFlexGrow msFlexNegative msFlexOrder msFlexPositive msFlexShrink msGridColumn msGridColumnSpan msGridRow msGridRowSpan WebkitAnimationIterationCount WebkitBoxFlex WebKitBoxFlexGroup WebkitBoxOrdinalGroup WebkitColumnCount WebkitColumns WebkitFlex WebkitFlexGrow WebkitFlexPositive WebkitFlexShrink WebkitLineClamp".split(" "));function Pc(e,t,n){var l=t.indexOf("--")===0;n==null||typeof n=="boolean"||n===""?l?e.setProperty(t,""):t==="float"?e.cssFloat="":e[t]="":l?e.setProperty(t,n):typeof n!="number"||n===0||R0.has(t)?t==="float"?e.cssFloat=n:e[t]=(""+n).trim():e[t]=n+"px"}function Vd(e,t,n){if(t!=null&&typeof t!="object")throw Error(C(62));if(e=e.style,n!=null){for(var l in n)!n.hasOwnProperty(l)||t!=null&&t.hasOwnProperty(l)||(l.indexOf("--")===0?e.setProperty(l,""):l==="float"?e.cssFloat="":e[l]="");for(var i in t)l=t[i],t.hasOwnProperty(i)&&n[i]!==l&&Pc(e,i,l)}else for(var a in t)t.hasOwnProperty(a)&&Pc(e,a,t[a])}function ar(e){if(e.indexOf("-")===-1)return!1;switch(e){case"annotation-xml":case"color-profile":case"font-face":case"font-face-src":case"font-face-uri":case"font-face-format":case"font-face-name":case"missing-glyph":return!1;default:return!0}}var U0=new Map([["acceptCharset","accept-charset"],["htmlFor","for"],["httpEquiv","http-equiv"],["crossOrigin","crossorigin"],["accentHeight","accent-height"],["alignmentBaseline","alignment-baseline"],["arabicForm","arabic-form"],["baselineShift","baseline-shift"],["capHeight","cap-height"],["clipPath","clip-path"],["clipRule","clip-rule"],["colorInterpolation","color-interpolation"],["colorInterpolationFilters","color-interpolation-filters"],["colorProfile","color-profile"],["colorRendering","color-rendering"],["dominantBaseline","dominant-baseline"],["enableBackground","enable-background"],["fillOpacity","fill-opacity"],["fillRule","fill-rule"],["floodColor","flood-color"],["floodOpacity","flood-opacity"],["fontFamily","font-family"],["fontSize","font-size"],["fontSizeAdjust","font-size-adjust"],["fontStretch","font-stretch"],["fontStyle","font-style"],["fontVariant","font-variant"],["fontWeight","font-weight"],["glyphName","glyph-name"],["glyphOrientationHorizontal","glyph-orientation-horizontal"],["glyphOrientationVertical","glyph-orientation-vertical"],["horizAdvX","horiz-adv-x"],["horizOriginX","horiz-origin-x"],["imageRendering","image-rendering"],["letterSpacing","letter-spacing"],["lightingColor","lighting-color"],["markerEnd","marker-end"],["markerMid","marker-mid"],["markerStart","marker-start"],["overlinePosition","overline-position"],["overlineThickness","overline-thickness"],["paintOrder","paint-order"],["panose-1","panose-1"],["pointerEvents","pointer-events"],["renderingIntent","rendering-intent"],["shapeRendering","shape-rendering"],["stopColor","stop-color"],["stopOpacity","stop-opacity"],["strikethroughPosition","strikethrough-position"],["strikethroughThickness","strikethrough-thickness"],["strokeDasharray","stroke-dasharray"],["strokeDashoffset","stroke-dashoffset"],["strokeLinecap","stroke-linecap"],["strokeLinejoin","stroke-linejoin"],["strokeMiterlimit","stroke-miterlimit"],["strokeOpacity","stroke-opacity"],["strokeWidth","stroke-width"],["textAnchor","text-anchor"],["textDecoration","text-decoration"],["textRendering","text-rendering"],["transformOrigin","transform-origin"],["underlinePosition","underline-position"],["underlineThickness","underline-thickness"],["unicodeBidi","unicode-bidi"],["unicodeRange","unicode-range"],["unitsPerEm","units-per-em"],["vAlphabetic","v-alphabetic"],["vHanging","v-hanging"],["vIdeographic","v-ideographic"],["vMathematical","v-mathematical"],["vectorEffect","vector-effect"],["vertAdvY","vert-adv-y"],["vertOriginX","vert-origin-x"],["vertOriginY","vert-origin-y"],["wordSpacing","word-spacing"],["writingMode","writing-mode"],["xmlnsXlink","xmlns:xlink"],["xHeight","x-height"]]),V0=/^[\u0000-\u001F ]*j[\r\n\t]*a[\r\n\t]*v[\r\n\t]*a[\r\n\t]*s[\r\n\t]*c[\r\n\t]*r[\r\n\t]*i[\r\n\t]*p[\r\n\t]*t[\r\n\t]*:/i;function Xa(e){return V0.test(""+e)?"javascript:throw new Error('React has blocked a javascript: URL as a security precaution.')":e}function Wt(){}var hs=null;function ur(e){return e=e.target||e.srcElement||window,e.correspondingUseElement&&(e=e.correspondingUseElement),e.nodeType===3?e.parentNode:e}var Nl=null,jl=null;function Ic(e){var t=ui(e);if(t&&(e=t.stateNode)){var n=e[We]||null;e:switch(e=t.stateNode,t.type){case"input":if(gs(e,n.value,n.defaultValue,n.defaultValue,n.checked,n.defaultChecked,n.type,n.name),t=n.name,n.type==="radio"&&t!=null){for(n=e;n.parentNode;)n=n.parentNode;for(n=n.querySelectorAll('input[name="'+St(""+t)+'"][type="radio"]'),t=0;t<n.length;t++){var l=n[t];if(l!==e&&l.form===e.form){var i=l[We]||null;if(!i)throw Error(C(90));gs(l,i.value,i.defaultValue,i.defaultValue,i.checked,i.defaultChecked,i.type,i.name)}}for(t=0;t<n.length;t++)l=n[t],l.form===e.form&&Bd(l)}break e;case"textarea":Rd(e,n.value,n.defaultValue);break e;case"select":t=n.value,t!=null&&ql(e,!!n.multiple,t,!1)}}}var To=!1;function Ld(e,t,n){if(To)return e(t,n);To=!0;try{var l=e(t);return l}finally{if(To=!1,(Nl!==null||jl!==null)&&($u(),Nl&&(t=Nl,e=jl,jl=Nl=null,Ic(t),e)))for(t=0;t<e.length;t++)Ic(e[t])}}function ji(e,t){var n=e.stateNode;if(n===null)return null;var l=n[We]||null;if(l===null)return null;n=l[t];e:switch(t){case"onClick":case"onClickCapture":case"onDoubleClick":case"onDoubleClickCapture":case"onMouseDown":case"onMouseDownCapture":case"onMouseMove":case"onMouseMoveCapture":case"onMouseUp":case"onMouseUpCapture":case"onMouseEnter":(l=!l.disabled)||(e=e.type,l=!(e==="button"||e==="input"||e==="select"||e==="textarea")),e=!l;break e;default:e=!1}if(e)return null;if(n&&typeof n!="function")throw Error(C(231,t,typeof n));return n}var nn=!(typeof window>"u"||typeof window.document>"u"||typeof window.document.createElement>"u"),vs=!1;if(nn)try{El={},Object.defineProperty(El,"passive",{get:function(){vs=!0}}),window.addEventListener("test",El,El),window.removeEventListener("test",El,El)}catch{vs=!1}var El,wn=null,or=null,$a=null;function kd(){if($a)return $a;var e,t=or,n=t.length,l,i="value"in wn?wn.value:wn.textContent,a=i.length;for(e=0;e<n&&t[e]===i[e];e++);var u=n-e;for(l=1;l<=u&&t[n-l]===i[a-l];l++);return $a=i.slice(e,1<l?1-l:void 0)}function Za(e){var t=e.keyCode;return"charCode"in e?(e=e.charCode,e===0&&t===13&&(e=13)):e=t,e===10&&(e=13),32<=e||e===13?e:0}function Na(){return!0}function ef(){return!1}function Pe(e){function t(n,l,i,a,u){this._reactName=n,this._targetInst=i,this.type=l,this.nativeEvent=a,this.target=u,this.currentTarget=null;for(var o in e)e.hasOwnProperty(o)&&(n=e[o],this[o]=n?n(a):a[o]);return this.isDefaultPrevented=(a.defaultPrevented!=null?a.defaultPrevented:a.returnValue===!1)?Na:ef,this.isPropagationStopped=ef,this}return oe(t.prototype,{preventDefault:function(){this.defaultPrevented=!0;var n=this.nativeEvent;n&&(n.preventDefault?n.preventDefault():typeof n.returnValue!="unknown"&&(n.returnValue=!1),this.isDefaultPrevented=Na)},stopPropagation:function(){var n=this.nativeEvent;n&&(n.stopPropagation?n.stopPropagation():typeof n.cancelBubble!="unknown"&&(n.cancelBubble=!0),this.isPropagationStopped=Na)},persist:function(){},isPersistent:Na}),t}var dl={eventPhase:0,bubbles:0,cancelable:0,timeStamp:function(e){return e.timeStamp||Date.now()},defaultPrevented:0,isTrusted:0},Ru=Pe(dl),oa=oe({},dl,{view:0,detail:0}),L0=Pe(oa),Fo,No,yi,Uu=oe({},oa,{screenX:0,screenY:0,clientX:0,clientY:0,pageX:0,pageY:0,ctrlKey:0,shiftKey:0,altKey:0,metaKey:0,getModifierState:sr,button:0,buttons:0,relatedTarget:function(e){return e.relatedTarget===void 0?e.fromElement===e.srcElement?e.toElement:e.fromElement:e.relatedTarget},movementX:function(e){return"movementX"in e?e.movementX:(e!==yi&&(yi&&e.type==="mousemove"?(Fo=e.screenX-yi.screenX,No=e.screenY-yi.screenY):No=Fo=0,yi=e),Fo)},movementY:function(e){return"movementY"in e?e.movementY:No}}),tf=Pe(Uu),k0=oe({},Uu,{dataTransfer:0}),G0=Pe(k0),q0=oe({},oa,{relatedTarget:0}),Oo=Pe(q0),j0=oe({},dl,{animationName:0,elapsedTime:0,pseudoElement:0}),Y0=Pe(j0),Q0=oe({},dl,{clipboardData:function(e){return"clipboardData"in e?e.clipboardData:window.clipboardData}}),X0=Pe(Q0),$0=oe({},dl,{data:0}),nf=Pe($0),Z0={Esc:"Escape",Spacebar:" ",Left:"ArrowLeft",Up:"ArrowUp",Right:"ArrowRight",Down:"ArrowDown",Del:"Delete",Win:"OS",Menu:"ContextMenu",Apps:"ContextMenu",Scroll:"ScrollLock",MozPrintableKey:"Unidentified"},K0={8:"Backspace",9:"Tab",12:"Clear",13:"Enter",16:"Shift",17:"Control",18:"Alt",19:"Pause",20:"CapsLock",27:"Escape",32:" ",33:"PageUp",34:"PageDown",35:"End",36:"Home",37:"ArrowLeft",38:"ArrowUp",39:"ArrowRight",40:"ArrowDown",45:"Insert",46:"Delete",112:"F1",113:"F2",114:"F3",115:"F4",116:"F5",117:"F6",118:"F7",119:"F8",120:"F9",121:"F10",122:"F11",123:"F12",144:"NumLock",145:"ScrollLock",224:"Meta"},J0={Alt:"altKey",Control:"ctrlKey",Meta:"metaKey",Shift:"shiftKey"};function W0(e){var t=this.nativeEvent;return t.getModifierState?t.getModifierState(e):(e=J0[e])?!!t[e]:!1}function sr(){return W0}var P0=oe({},oa,{key:function(e){if(e.key){var t=Z0[e.key]||e.key;if(t!=="Unidentified")return t}return e.type==="keypress"?(e=Za(e),e===13?"Enter":String.fromCharCode(e)):e.type==="keydown"||e.type==="keyup"?K0[e.keyCode]||"Unidentified":""},code:0,location:0,ctrlKey:0,shiftKey:0,altKey:0,metaKey:0,repeat:0,locale:0,getModifierState:sr,charCode:function(e){return e.type==="keypress"?Za(e):0},keyCode:function(e){return e.type==="keydown"||e.type==="keyup"?e.keyCode:0},which:function(e){return e.type==="keypress"?Za(e):e.type==="keydown"||e.type==="keyup"?e.keyCode:0}}),I0=Pe(P0),eh=oe({},Uu,{pointerId:0,width:0,height:0,pressure:0,tangentialPressure:0,tiltX:0,tiltY:0,twist:0,pointerType:0,isPrimary:0}),lf=Pe(eh),th=oe({},oa,{touches:0,targetTouches:0,changedTouches:0,altKey:0,metaKey:0,ctrlKey:0,shiftKey:0,getModifierState:sr}),nh=Pe(th),lh=oe({},dl,{propertyName:0,elapsedTime:0,pseudoElement:0}),ih=Pe(lh),ah=oe({},Uu,{deltaX:function(e){return"deltaX"in e?e.deltaX:"wheelDeltaX"in e?-e.wheelDeltaX:0},deltaY:function(e){return"deltaY"in e?e.deltaY:"wheelDeltaY"in e?-e.wheelDeltaY:"wheelDelta"in e?-e.wheelDelta:0},deltaZ:0,deltaMode:0}),uh=Pe(ah),oh=oe({},dl,{newState:0,oldState:0}),sh=Pe(oh),rh=[9,13,27,32],rr=nn&&"CompositionEvent"in window,Di=null;nn&&"documentMode"in document&&(Di=document.documentMode);var ch=nn&&"TextEvent"in window&&!Di,Gd=nn&&(!rr||Di&&8<Di&&11>=Di),af=" ",uf=!1;function qd(e,t){switch(e){case"keyup":return rh.indexOf(t.keyCode)!==-1;case"keydown":return t.keyCode!==229;case"keypress":case"mousedown":case"focusout":return!0;default:return!1}}function jd(e){return e=e.detail,typeof e=="object"&&"data"in e?e.data:null}var Ol=!1;function fh(e,t){switch(e){case"compositionend":return jd(t);case"keypress":return t.which!==32?null:(uf=!0,af);case"textInput":return e=t.data,e===af&&uf?null:e;default:return null}}function dh(e,t){if(Ol)return e==="compositionend"||!rr&&qd(e,t)?(e=kd(),$a=or=wn=null,Ol=!1,e):null;switch(e){case"paste":return null;case"keypress":if(!(t.ctrlKey||t.altKey||t.metaKey)||t.ctrlKey&&t.altKey){if(t.char&&1<t.char.length)return t.char;if(t.which)return String.fromCharCode(t.which)}return null;case"compositionend":return Gd&&t.locale!=="ko"?null:t.data;default:return null}}var ph={color:!0,date:!0,datetime:!0,"datetime-local":!0,email:!0,month:!0,number:!0,password:!0,range:!0,search:!0,tel:!0,text:!0,time:!0,url:!0,week:!0};function of(e){var t=e&&e.nodeName&&e.nodeName.toLowerCase();return t==="input"?!!ph[e.type]:t==="textarea"}function Yd(e,t,n,l){Nl?jl?jl.push(l):jl=[l]:Nl=l,t=Au(t,"onChange"),0<t.length&&(n=new Ru("onChange","change",null,n,l),e.push({event:n,listeners:t}))}var Ti=null,Yi=null;function gh(e){Lg(e,0)}function Vu(e){var t=Mi(e);if(Bd(t))return e}function sf(e,t){if(e==="change")return t}var Qd=!1;nn&&(nn?(Ba="oninput"in document,Ba||(Bo=document.createElement("div"),Bo.setAttribute("oninput","return;"),Ba=typeof Bo.oninput=="function"),Oa=Ba):Oa=!1,Qd=Oa&&(!document.documentMode||9<document.documentMode));var Oa,Ba,Bo;function rf(){Ti&&(Ti.detachEvent("onpropertychange",Xd),Yi=Ti=null)}function Xd(e){if(e.propertyName==="value"&&Vu(Yi)){var t=[];Yd(t,Yi,e,ur(e)),Ld(gh,t)}}function mh(e,t,n){e==="focusin"?(rf(),Ti=t,Yi=n,Ti.attachEvent("onpropertychange",Xd)):e==="focusout"&&rf()}function hh(e){if(e==="selectionchange"||e==="keyup"||e==="keydown")return Vu(Yi)}function vh(e,t){if(e==="click")return Vu(t)}function yh(e,t){if(e==="input"||e==="change")return Vu(t)}function bh(e,t){return e===t&&(e!==0||1/e===1/t)||e!==e&&t!==t}var ft=typeof Object.is=="function"?Object.is:bh;function Qi(e,t){if(ft(e,t))return!0;if(typeof e!="object"||e===null||typeof t!="object"||t===null)return!1;var n=Object.keys(e),l=Object.keys(t);if(n.length!==l.length)return!1;for(l=0;l<n.length;l++){var i=n[l];if(!fs.call(t,i)||!ft(e[i],t[i]))return!1}return!0}function cf(e){for(;e&&e.firstChild;)e=e.firstChild;return e}function ff(e,t){var n=cf(e);e=0;for(var l;n;){if(n.nodeType===3){if(l=e+n.textContent.length,e<=t&&l>=t)return{node:n,offset:t-e};e=l}e:{for(;n;){if(n.nextSibling){n=n.nextSibling;break e}n=n.parentNode}n=void 0}n=cf(n)}}function $d(e,t){return e&&t?e===t?!0:e&&e.nodeType===3?!1:t&&t.nodeType===3?$d(e,t.parentNode):"contains"in e?e.contains(t):e.compareDocumentPosition?!!(e.compareDocumentPosition(t)&16):!1:!1}function Zd(e){e=e!=null&&e.ownerDocument!=null&&e.ownerDocument.defaultView!=null?e.ownerDocument.defaultView:window;for(var t=cu(e.document);t instanceof e.HTMLIFrameElement;){try{var n=typeof t.contentWindow.location.href=="string"}catch{n=!1}if(n)e=t.contentWindow;else break;t=cu(e.document)}return t}function cr(e){var t=e&&e.nodeName&&e.nodeName.toLowerCase();return t&&(t==="input"&&(e.type==="text"||e.type==="search"||e.type==="tel"||e.type==="url"||e.type==="password")||t==="textarea"||e.contentEditable==="true")}var Sh=nn&&"documentMode"in document&&11>=document.documentMode,Bl=null,ys=null,Fi=null,bs=!1;function df(e,t,n){var l=n.window===n?n.document:n.nodeType===9?n:n.ownerDocument;bs||Bl==null||Bl!==cu(l)||(l=Bl,"selectionStart"in l&&cr(l)?l={start:l.selectionStart,end:l.selectionEnd}:(l=(l.ownerDocument&&l.ownerDocument.defaultView||window).getSelection(),l={anchorNode:l.anchorNode,anchorOffset:l.anchorOffset,focusNode:l.focusNode,focusOffset:l.focusOffset}),Fi&&Qi(Fi,l)||(Fi=l,l=Au(ys,"onSelect"),0<l.length&&(t=new Ru("onSelect","select",null,t,n),e.push({event:t,listeners:l}),t.target=Bl)))}function Jn(e,t){var n={};return n[e.toLowerCase()]=t.toLowerCase(),n["Webkit"+e]="webkit"+t,n["Moz"+e]="moz"+t,n}var Hl={animationend:Jn("Animation","AnimationEnd"),animationiteration:Jn("Animation","AnimationIteration"),animationstart:Jn("Animation","AnimationStart"),transitionrun:Jn("Transition","TransitionRun"),transitionstart:Jn("Transition","TransitionStart"),transitioncancel:Jn("Transition","TransitionCancel"),transitionend:Jn("Transition","TransitionEnd")},Ho={},Kd={};nn&&(Kd=document.createElement("div").style,"AnimationEvent"in window||(delete Hl.animationend.animation,delete Hl.animationiteration.animation,delete Hl.animationstart.animation),"TransitionEvent"in window||delete Hl.transitionend.transition);function pl(e){if(Ho[e])return Ho[e];if(!Hl[e])return e;var t=Hl[e],n;for(n in t)if(t.hasOwnProperty(n)&&n in Kd)return Ho[e]=t[n];return e}var Jd=pl("animationend"),Wd=pl("animationiteration"),Pd=pl("animationstart"),xh=pl("transitionrun"),Ch=pl("transitionstart"),_h=pl("transitioncancel"),Id=pl("transitionend"),ep=new Map,Ss="abort auxClick beforeToggle cancel canPlay canPlayThrough click close contextMenu copy cut drag dragEnd dragEnter dragExit dragLeave dragOver dragStart drop durationChange emptied encrypted ended error gotPointerCapture input invalid keyDown keyPress keyUp load loadedData loadedMetadata loadStart lostPointerCapture mouseDown mouseMove mouseOut mouseOver mouseUp paste pause play playing pointerCancel pointerDown pointerMove pointerOut pointerOver pointerUp progress rateChange reset resize seeked seeking stalled submit suspend timeUpdate touchCancel touchEnd touchStart volumeChange scroll toggle touchMove waiting wheel".split(" ");Ss.push("scrollEnd");function Ft(e,t){ep.set(e,t),fl(t,[e])}var fu=typeof reportError=="function"?reportError:function(e){if(typeof window=="object"&&typeof window.ErrorEvent=="function"){var t=new window.ErrorEvent("error",{bubbles:!0,cancelable:!0,message:typeof e=="object"&&e!==null&&typeof e.message=="string"?String(e.message):String(e),error:e});if(!window.dispatchEvent(t))return}else if(typeof process=="object"&&typeof process.emit=="function"){process.emit("uncaughtException",e);return}console.error(e)},ht=[],Rl=0,fr=0;function Lu(){for(var e=Rl,t=fr=Rl=0;t<e;){var n=ht[t];ht[t++]=null;var l=ht[t];ht[t++]=null;var i=ht[t];ht[t++]=null;var a=ht[t];if(ht[t++]=null,l!==null&&i!==null){var u=l.pending;u===null?i.next=i:(i.next=u.next,u.next=i),l.pending=i}a!==0&&tp(n,i,a)}}function ku(e,t,n,l){ht[Rl++]=e,ht[Rl++]=t,ht[Rl++]=n,ht[Rl++]=l,fr|=l,e.lanes|=l,e=e.alternate,e!==null&&(e.lanes|=l)}function dr(e,t,n,l){return ku(e,t,n,l),du(e)}function gl(e,t){return ku(e,null,null,t),du(e)}function tp(e,t,n){e.lanes|=n;var l=e.alternate;l!==null&&(l.lanes|=n);for(var i=!1,a=e.return;a!==null;)a.childLanes|=n,l=a.alternate,l!==null&&(l.childLanes|=n),a.tag===22&&(e=a.stateNode,e===null||e._visibility&1||(i=!0)),e=a,a=a.return;return e.tag===3?(a=e.stateNode,i&&t!==null&&(i=31-rt(n),e=a.hiddenUpdates,l=e[i],l===null?e[i]=[t]:l.push(t),t.lane=n|536870912),a):null}function du(e){if(50<ki)throw ki=0,Gs=null,Error(C(185));for(var t=e.return;t!==null;)e=t,t=e.return;return e.tag===3?e.stateNode:null}var Ul={};function Eh(e,t,n,l){this.tag=e,this.key=n,this.sibling=this.child=this.return=this.stateNode=this.type=this.elementType=null,this.index=0,this.refCleanup=this.ref=null,this.pendingProps=t,this.dependencies=this.memoizedState=this.updateQueue=this.memoizedProps=null,this.mode=l,this.subtreeFlags=this.flags=0,this.deletions=null,this.childLanes=this.lanes=0,this.alternate=null}function at(e,t,n,l){return new Eh(e,t,n,l)}function pr(e){return e=e.prototype,!(!e||!e.isReactComponent)}function It(e,t){var n=e.alternate;return n===null?(n=at(e.tag,t,e.key,e.mode),n.elementType=e.elementType,n.type=e.type,n.stateNode=e.stateNode,n.alternate=e,e.alternate=n):(n.pendingProps=t,n.type=e.type,n.flags=0,n.subtreeFlags=0,n.deletions=null),n.flags=e.flags&65011712,n.childLanes=e.childLanes,n.lanes=e.lanes,n.child=e.child,n.memoizedProps=e.memoizedProps,n.memoizedState=e.memoizedState,n.updateQueue=e.updateQueue,t=e.dependencies,n.dependencies=t===null?null:{lanes:t.lanes,firstContext:t.firstContext},n.sibling=e.sibling,n.index=e.index,n.ref=e.ref,n.refCleanup=e.refCleanup,n}function np(e,t){e.flags&=65011714;var n=e.alternate;return n===null?(e.childLanes=0,e.lanes=t,e.child=null,e.subtreeFlags=0,e.memoizedProps=null,e.memoizedState=null,e.updateQueue=null,e.dependencies=null,e.stateNode=null):(e.childLanes=n.childLanes,e.lanes=n.lanes,e.child=n.child,e.subtreeFlags=0,e.deletions=null,e.memoizedProps=n.memoizedProps,e.memoizedState=n.memoizedState,e.updateQueue=n.updateQueue,e.type=n.type,t=n.dependencies,e.dependencies=t===null?null:{lanes:t.lanes,firstContext:t.firstContext}),e}function Ka(e,t,n,l,i,a){var u=0;if(l=e,typeof e=="function")pr(e)&&(u=1);else if(typeof e=="string")u=z1(e,n,Vt.current)?26:e==="html"||e==="head"||e==="body"?27:5;else e:switch(e){case os:return e=at(31,n,t,i),e.elementType=os,e.lanes=a,e;case Dl:return nl(n.children,i,a,t);case xd:u=8,i|=24;break;case is:return e=at(12,n,t,i|2),e.elementType=is,e.lanes=a,e;case as:return e=at(13,n,t,i),e.elementType=as,e.lanes=a,e;case us:return e=at(19,n,t,i),e.elementType=us,e.lanes=a,e;default:if(typeof e=="object"&&e!==null)switch(e.$$typeof){case Jt:u=10;break e;case Cd:u=9;break e;case Is:u=11;break e;case er:u=14;break e;case yn:u=16,l=null;break e}u=29,n=Error(C(130,e===null?"null":typeof e,"")),l=null}return t=at(u,n,t,i),t.elementType=e,t.type=l,t.lanes=a,t}function nl(e,t,n,l){return e=at(7,e,l,t),e.lanes=n,e}function Ro(e,t,n){return e=at(6,e,null,t),e.lanes=n,e}function lp(e){var t=at(18,null,null,0);return t.stateNode=e,t}function Uo(e,t,n){return t=at(4,e.children!==null?e.children:[],e.key,t),t.lanes=n,t.stateNode={containerInfo:e.containerInfo,pendingChildren:null,implementation:e.implementation},t}var pf=new WeakMap;function xt(e,t){if(typeof e=="object"&&e!==null){var n=pf.get(e);return n!==void 0?n:(t={value:e,source:t,stack:$c(t)},pf.set(e,t),t)}return{value:e,source:t,stack:$c(t)}}var Vl=[],Ll=0,pu=null,Xi=0,yt=[],bt=0,Vn=null,Ht=1,Rt="";function Zt(e,t){Vl[Ll++]=Xi,Vl[Ll++]=pu,pu=e,Xi=t}function ip(e,t,n){yt[bt++]=Ht,yt[bt++]=Rt,yt[bt++]=Vn,Vn=e;var l=Ht;e=Rt;var i=32-rt(l)-1;l&=~(1<<i),n+=1;var a=32-rt(t)+i;if(30<a){var u=i-i%5;a=(l&(1<<u)-1).toString(32),l>>=u,i-=u,Ht=1<<32-rt(t)+i|n<<i|l,Rt=a+e}else Ht=1<<a|n<<i|l,Rt=e}function gr(e){e.return!==null&&(Zt(e,1),ip(e,1,0))}function mr(e){for(;e===pu;)pu=Vl[--Ll],Vl[Ll]=null,Xi=Vl[--Ll],Vl[Ll]=null;for(;e===Vn;)Vn=yt[--bt],yt[bt]=null,Rt=yt[--bt],yt[bt]=null,Ht=yt[--bt],yt[bt]=null}function ap(e,t){yt[bt++]=Ht,yt[bt++]=Rt,yt[bt++]=Vn,Ht=t.id,Rt=t.overflow,Vn=e}var Be=null,ue=null,j=!1,Tn=null,Ct=!1,xs=Error(C(519));function Ln(e){var t=Error(C(418,1<arguments.length&&arguments[1]!==void 0&&arguments[1]?"text":"HTML",""));throw $i(xt(t,e)),xs}function gf(e){var t=e.stateNode,n=e.type,l=e.memoizedProps;switch(t[Oe]=e,t[We]=l,n){case"dialog":k("cancel",t),k("close",t);break;case"iframe":case"object":case"embed":k("load",t);break;case"video":case"audio":for(n=0;n<Wi.length;n++)k(Wi[n],t);break;case"source":k("error",t);break;case"img":case"image":case"link":k("error",t),k("load",t);break;case"details":k("toggle",t);break;case"input":k("invalid",t),Hd(t,l.value,l.defaultValue,l.checked,l.defaultChecked,l.type,l.name,!0);break;case"select":k("invalid",t);break;case"textarea":k("invalid",t),Ud(t,l.value,l.defaultValue,l.children)}n=l.children,typeof n!="string"&&typeof n!="number"&&typeof n!="bigint"||t.textContent===""+n||l.suppressHydrationWarning===!0||Gg(t.textContent,n)?(l.popover!=null&&(k("beforetoggle",t),k("toggle",t)),l.onScroll!=null&&k("scroll",t),l.onScrollEnd!=null&&k("scrollend",t),l.onClick!=null&&(t.onclick=Wt),t=!0):t=!1,t||Ln(e,!0)}function mf(e){for(Be=e.return;Be;)switch(Be.tag){case 5:case 31:case 13:Ct=!1;return;case 27:case 3:Ct=!0;return;default:Be=Be.return}}function wl(e){if(e!==Be)return!1;if(!j)return mf(e),j=!0,!1;var t=e.tag,n;if((n=t!==3&&t!==27)&&((n=t===5)&&(n=e.type,n=!(n!=="form"&&n!=="button")||Xs(e.type,e.memoizedProps)),n=!n),n&&ue&&Ln(e),mf(e),t===13){if(e=e.memoizedState,e=e!==null?e.dehydrated:null,!e)throw Error(C(317));ue=ld(e)}else if(t===31){if(e=e.memoizedState,e=e!==null?e.dehydrated:null,!e)throw Error(C(317));ue=ld(e)}else t===27?(t=ue,jn(e.type)?(e=Js,Js=null,ue=e):ue=t):ue=Be?Et(e.stateNode.nextSibling):null;return!0}function ul(){ue=Be=null,j=!1}function Vo(){var e=Tn;return e!==null&&(Ke===null?Ke=e:Ke.push.apply(Ke,e),Tn=null),e}function $i(e){Tn===null?Tn=[e]:Tn.push(e)}var Cs=Lt(null),ml=null,Pt=null;function Sn(e,t,n){te(Cs,t._currentValue),t._currentValue=n}function en(e){e._currentValue=Cs.current,De(Cs)}function _s(e,t,n){for(;e!==null;){var l=e.alternate;if((e.childLanes&t)!==t?(e.childLanes|=t,l!==null&&(l.childLanes|=t)):l!==null&&(l.childLanes&t)!==t&&(l.childLanes|=t),e===n)break;e=e.return}}function Es(e,t,n,l){var i=e.child;for(i!==null&&(i.return=e);i!==null;){var a=i.dependencies;if(a!==null){var u=i.child;a=a.firstContext;e:for(;a!==null;){var o=a;a=i;for(var s=0;s<t.length;s++)if(o.context===t[s]){a.lanes|=n,o=a.alternate,o!==null&&(o.lanes|=n),_s(a.return,n,e),l||(u=null);break e}a=o.next}}else if(i.tag===18){if(u=i.return,u===null)throw Error(C(341));u.lanes|=n,a=u.alternate,a!==null&&(a.lanes|=n),_s(u,n,e),u=null}else u=i.child;if(u!==null)u.return=i;else for(u=i;u!==null;){if(u===e){u=null;break}if(i=u.sibling,i!==null){i.return=u.return,u=i;break}u=u.return}i=u}}function oi(e,t,n,l){e=null;for(var i=t,a=!1;i!==null;){if(!a){if((i.flags&524288)!==0)a=!0;else if((i.flags&262144)!==0)break}if(i.tag===10){var u=i.alternate;if(u===null)throw Error(C(387));if(u=u.memoizedProps,u!==null){var o=i.type;ft(i.pendingProps.value,u.value)||(e!==null?e.push(o):e=[o])}}else if(i===uu.current){if(u=i.alternate,u===null)throw Error(C(387));u.memoizedState.memoizedState!==i.memoizedState.memoizedState&&(e!==null?e.push(Ii):e=[Ii])}i=i.return}e!==null&&Es(t,e,n,l),t.flags|=262144}function gu(e){for(e=e.firstContext;e!==null;){if(!ft(e.context._currentValue,e.memoizedValue))return!0;e=e.next}return!1}function ol(e){ml=e,Pt=null,e=e.dependencies,e!==null&&(e.firstContext=null)}function He(e){return up(ml,e)}function Ha(e,t){return ml===null&&ol(e),up(e,t)}function up(e,t){var n=t._currentValue;if(t={context:t,memoizedValue:n,next:null},Pt===null){if(e===null)throw Error(C(308));Pt=t,e.dependencies={lanes:0,firstContext:t},e.flags|=524288}else Pt=Pt.next=t;return n}var wh=typeof AbortController<"u"?AbortController:function(){var e=[],t=this.signal={aborted:!1,addEventListener:function(n,l){e.push(l)}};this.abort=function(){t.aborted=!0,e.forEach(function(n){return n()})}},Mh=we.unstable_scheduleCallback,zh=we.unstable_NormalPriority,Ce={$$typeof:Jt,Consumer:null,Provider:null,_currentValue:null,_currentValue2:null,_threadCount:0};function hr(){return{controller:new wh,data:new Map,refCount:0}}function sa(e){e.refCount--,e.refCount===0&&Mh(zh,function(){e.controller.abort()})}var Ni=null,ws=0,Wl=0,Yl=null;function Ah(e,t){if(Ni===null){var n=Ni=[];ws=0,Wl=Gr(),Yl={status:"pending",value:void 0,then:function(l){n.push(l)}}}return ws++,t.then(hf,hf),t}function hf(){if(--ws===0&&Ni!==null){Yl!==null&&(Yl.status="fulfilled");var e=Ni;Ni=null,Wl=0,Yl=null;for(var t=0;t<e.length;t++)(0,e[t])()}}function Dh(e,t){var n=[],l={status:"pending",value:null,reason:null,then:function(i){n.push(i)}};return e.then(function(){l.status="fulfilled",l.value=t;for(var i=0;i<n.length;i++)(0,n[i])(t)},function(i){for(l.status="rejected",l.reason=i,i=0;i<n.length;i++)(0,n[i])(void 0)}),l}var vf=B.S;B.S=function(e,t){Sg=ot(),typeof t=="object"&&t!==null&&typeof t.then=="function"&&Ah(e,t),vf!==null&&vf(e,t)};var ll=Lt(null);function vr(){var e=ll.current;return e!==null?e:ee.pooledCache}function Ja(e,t){t===null?te(ll,ll.current):te(ll,t.pool)}function op(){var e=vr();return e===null?null:{parent:Ce._currentValue,pool:e}}var si=Error(C(460)),yr=Error(C(474)),Gu=Error(C(542)),mu={then:function(){}};function yf(e){return e=e.status,e==="fulfilled"||e==="rejected"}function sp(e,t,n){switch(n=e[n],n===void 0?e.push(t):n!==t&&(t.then(Wt,Wt),t=n),t.status){case"fulfilled":return t.value;case"rejected":throw e=t.reason,Sf(e),e;default:if(typeof t.status=="string")t.then(Wt,Wt);else{if(e=ee,e!==null&&100<e.shellSuspendCounter)throw Error(C(482));e=t,e.status="pending",e.then(function(l){if(t.status==="pending"){var i=t;i.status="fulfilled",i.value=l}},function(l){if(t.status==="pending"){var i=t;i.status="rejected",i.reason=l}})}switch(t.status){case"fulfilled":return t.value;case"rejected":throw e=t.reason,Sf(e),e}throw il=t,si}}function In(e){try{var t=e._init;return t(e._payload)}catch(n){throw n!==null&&typeof n=="object"&&typeof n.then=="function"?(il=n,si):n}}var il=null;function bf(){if(il===null)throw Error(C(459));var e=il;return il=null,e}function Sf(e){if(e===si||e===Gu)throw Error(C(483))}var Ql=null,Zi=0;function Ra(e){var t=Zi;return Zi+=1,Ql===null&&(Ql=[]),sp(Ql,e,t)}function bi(e,t){t=t.props.ref,e.ref=t!==void 0?t:null}function Ua(e,t){throw t.$$typeof===m0?Error(C(525)):(e=Object.prototype.toString.call(t),Error(C(31,e==="[object Object]"?"object with keys {"+Object.keys(t).join(", ")+"}":e)))}function rp(e){function t(p,f){if(e){var h=p.deletions;h===null?(p.deletions=[f],p.flags|=16):h.push(f)}}function n(p,f){if(!e)return null;for(;f!==null;)t(p,f),f=f.sibling;return null}function l(p){for(var f=new Map;p!==null;)p.key!==null?f.set(p.key,p):f.set(p.index,p),p=p.sibling;return f}function i(p,f){return p=It(p,f),p.index=0,p.sibling=null,p}function a(p,f,h){return p.index=h,e?(h=p.alternate,h!==null?(h=h.index,h<f?(p.flags|=67108866,f):h):(p.flags|=67108866,f)):(p.flags|=1048576,f)}function u(p){return e&&p.alternate===null&&(p.flags|=67108866),p}function o(p,f,h,b){return f===null||f.tag!==6?(f=Ro(h,p.mode,b),f.return=p,f):(f=i(f,h),f.return=p,f)}function s(p,f,h,b){var z=h.type;return z===Dl?m(p,f,h.props.children,b,h.key):f!==null&&(f.elementType===z||typeof z=="object"&&z!==null&&z.$$typeof===yn&&In(z)===f.type)?(f=i(f,h.props),bi(f,h),f.return=p,f):(f=Ka(h.type,h.key,h.props,null,p.mode,b),bi(f,h),f.return=p,f)}function r(p,f,h,b){return f===null||f.tag!==4||f.stateNode.containerInfo!==h.containerInfo||f.stateNode.implementation!==h.implementation?(f=Uo(h,p.mode,b),f.return=p,f):(f=i(f,h.children||[]),f.return=p,f)}function m(p,f,h,b,z){return f===null||f.tag!==7?(f=nl(h,p.mode,b,z),f.return=p,f):(f=i(f,h),f.return=p,f)}function v(p,f,h){if(typeof f=="string"&&f!==""||typeof f=="number"||typeof f=="bigint")return f=Ro(""+f,p.mode,h),f.return=p,f;if(typeof f=="object"&&f!==null){switch(f.$$typeof){case za:return h=Ka(f.type,f.key,f.props,null,p.mode,h),bi(h,f),h.return=p,h;case Ei:return f=Uo(f,p.mode,h),f.return=p,f;case yn:return f=In(f),v(p,f,h)}if(wi(f)||vi(f))return f=nl(f,p.mode,h,null),f.return=p,f;if(typeof f.then=="function")return v(p,Ra(f),h);if(f.$$typeof===Jt)return v(p,Ha(p,f),h);Ua(p,f)}return null}function d(p,f,h,b){var z=f!==null?f.key:null;if(typeof h=="string"&&h!==""||typeof h=="number"||typeof h=="bigint")return z!==null?null:o(p,f,""+h,b);if(typeof h=="object"&&h!==null){switch(h.$$typeof){case za:return h.key===z?s(p,f,h,b):null;case Ei:return h.key===z?r(p,f,h,b):null;case yn:return h=In(h),d(p,f,h,b)}if(wi(h)||vi(h))return z!==null?null:m(p,f,h,b,null);if(typeof h.then=="function")return d(p,f,Ra(h),b);if(h.$$typeof===Jt)return d(p,f,Ha(p,h),b);Ua(p,h)}return null}function c(p,f,h,b,z){if(typeof b=="string"&&b!==""||typeof b=="number"||typeof b=="bigint")return p=p.get(h)||null,o(f,p,""+b,z);if(typeof b=="object"&&b!==null){switch(b.$$typeof){case za:return p=p.get(b.key===null?h:b.key)||null,s(f,p,b,z);case Ei:return p=p.get(b.key===null?h:b.key)||null,r(f,p,b,z);case yn:return b=In(b),c(p,f,h,b,z)}if(wi(b)||vi(b))return p=p.get(h)||null,m(f,p,b,z,null);if(typeof b.then=="function")return c(p,f,h,Ra(b),z);if(b.$$typeof===Jt)return c(p,f,h,Ha(f,b),z);Ua(f,b)}return null}function S(p,f,h,b){for(var z=null,_=null,E=f,A=f=0,F=null;E!==null&&A<h.length;A++){E.index>A?(F=E,E=null):F=E.sibling;var N=d(p,E,h[A],b);if(N===null){E===null&&(E=F);break}e&&E&&N.alternate===null&&t(p,E),f=a(N,f,A),_===null?z=N:_.sibling=N,_=N,E=F}if(A===h.length)return n(p,E),j&&Zt(p,A),z;if(E===null){for(;A<h.length;A++)E=v(p,h[A],b),E!==null&&(f=a(E,f,A),_===null?z=E:_.sibling=E,_=E);return j&&Zt(p,A),z}for(E=l(E);A<h.length;A++)F=c(E,p,A,h[A],b),F!==null&&(e&&F.alternate!==null&&E.delete(F.key===null?A:F.key),f=a(F,f,A),_===null?z=F:_.sibling=F,_=F);return e&&E.forEach(function(Q){return t(p,Q)}),j&&Zt(p,A),z}function x(p,f,h,b){if(h==null)throw Error(C(151));for(var z=null,_=null,E=f,A=f=0,F=null,N=h.next();E!==null&&!N.done;A++,N=h.next()){E.index>A?(F=E,E=null):F=E.sibling;var Q=d(p,E,N.value,b);if(Q===null){E===null&&(E=F);break}e&&E&&Q.alternate===null&&t(p,E),f=a(Q,f,A),_===null?z=Q:_.sibling=Q,_=Q,E=F}if(N.done)return n(p,E),j&&Zt(p,A),z;if(E===null){for(;!N.done;A++,N=h.next())N=v(p,N.value,b),N!==null&&(f=a(N,f,A),_===null?z=N:_.sibling=N,_=N);return j&&Zt(p,A),z}for(E=l(E);!N.done;A++,N=h.next())N=c(E,p,A,N.value,b),N!==null&&(e&&N.alternate!==null&&E.delete(N.key===null?A:N.key),f=a(N,f,A),_===null?z=N:_.sibling=N,_=N);return e&&E.forEach(function(se){return t(p,se)}),j&&Zt(p,A),z}function w(p,f,h,b){if(typeof h=="object"&&h!==null&&h.type===Dl&&h.key===null&&(h=h.props.children),typeof h=="object"&&h!==null){switch(h.$$typeof){case za:e:{for(var z=h.key;f!==null;){if(f.key===z){if(z=h.type,z===Dl){if(f.tag===7){n(p,f.sibling),b=i(f,h.props.children),b.return=p,p=b;break e}}else if(f.elementType===z||typeof z=="object"&&z!==null&&z.$$typeof===yn&&In(z)===f.type){n(p,f.sibling),b=i(f,h.props),bi(b,h),b.return=p,p=b;break e}n(p,f);break}else t(p,f);f=f.sibling}h.type===Dl?(b=nl(h.props.children,p.mode,b,h.key),b.return=p,p=b):(b=Ka(h.type,h.key,h.props,null,p.mode,b),bi(b,h),b.return=p,p=b)}return u(p);case Ei:e:{for(z=h.key;f!==null;){if(f.key===z)if(f.tag===4&&f.stateNode.containerInfo===h.containerInfo&&f.stateNode.implementation===h.implementation){n(p,f.sibling),b=i(f,h.children||[]),b.return=p,p=b;break e}else{n(p,f);break}else t(p,f);f=f.sibling}b=Uo(h,p.mode,b),b.return=p,p=b}return u(p);case yn:return h=In(h),w(p,f,h,b)}if(wi(h))return S(p,f,h,b);if(vi(h)){if(z=vi(h),typeof z!="function")throw Error(C(150));return h=z.call(h),x(p,f,h,b)}if(typeof h.then=="function")return w(p,f,Ra(h),b);if(h.$$typeof===Jt)return w(p,f,Ha(p,h),b);Ua(p,h)}return typeof h=="string"&&h!==""||typeof h=="number"||typeof h=="bigint"?(h=""+h,f!==null&&f.tag===6?(n(p,f.sibling),b=i(f,h),b.return=p,p=b):(n(p,f),b=Ro(h,p.mode,b),b.return=p,p=b),u(p)):n(p,f)}return function(p,f,h,b){try{Zi=0;var z=w(p,f,h,b);return Ql=null,z}catch(E){if(E===si||E===Gu)throw E;var _=at(29,E,null,p.mode);return _.lanes=b,_.return=p,_}finally{}}}var sl=rp(!0),cp=rp(!1),bn=!1;function br(e){e.updateQueue={baseState:e.memoizedState,firstBaseUpdate:null,lastBaseUpdate:null,shared:{pending:null,lanes:0,hiddenCallbacks:null},callbacks:null}}function Ms(e,t){e=e.updateQueue,t.updateQueue===e&&(t.updateQueue={baseState:e.baseState,firstBaseUpdate:e.firstBaseUpdate,lastBaseUpdate:e.lastBaseUpdate,shared:e.shared,callbacks:null})}function Fn(e){return{lane:e,tag:0,payload:null,callback:null,next:null}}function Nn(e,t,n){var l=e.updateQueue;if(l===null)return null;if(l=l.shared,($&2)!==0){var i=l.pending;return i===null?t.next=t:(t.next=i.next,i.next=t),l.pending=t,t=du(e),tp(e,null,n),t}return ku(e,l,t,n),du(e)}function Oi(e,t,n){if(t=t.updateQueue,t!==null&&(t=t.shared,(n&4194048)!==0)){var l=t.lanes;l&=e.pendingLanes,n|=l,t.lanes=n,Ad(e,n)}}function Lo(e,t){var n=e.updateQueue,l=e.alternate;if(l!==null&&(l=l.updateQueue,n===l)){var i=null,a=null;if(n=n.firstBaseUpdate,n!==null){do{var u={lane:n.lane,tag:n.tag,payload:n.payload,callback:null,next:null};a===null?i=a=u:a=a.next=u,n=n.next}while(n!==null);a===null?i=a=t:a=a.next=t}else i=a=t;n={baseState:l.baseState,firstBaseUpdate:i,lastBaseUpdate:a,shared:l.shared,callbacks:l.callbacks},e.updateQueue=n;return}e=n.lastBaseUpdate,e===null?n.firstBaseUpdate=t:e.next=t,n.lastBaseUpdate=t}var zs=!1;function Bi(){if(zs){var e=Yl;if(e!==null)throw e}}function Hi(e,t,n,l){zs=!1;var i=e.updateQueue;bn=!1;var a=i.firstBaseUpdate,u=i.lastBaseUpdate,o=i.shared.pending;if(o!==null){i.shared.pending=null;var s=o,r=s.next;s.next=null,u===null?a=r:u.next=r,u=s;var m=e.alternate;m!==null&&(m=m.updateQueue,o=m.lastBaseUpdate,o!==u&&(o===null?m.firstBaseUpdate=r:o.next=r,m.lastBaseUpdate=s))}if(a!==null){var v=i.baseState;u=0,m=r=s=null,o=a;do{var d=o.lane&-536870913,c=d!==o.lane;if(c?(q&d)===d:(l&d)===d){d!==0&&d===Wl&&(zs=!0),m!==null&&(m=m.next={lane:0,tag:o.tag,payload:o.payload,callback:null,next:null});e:{var S=e,x=o;d=t;var w=n;switch(x.tag){case 1:if(S=x.payload,typeof S=="function"){v=S.call(w,v,d);break e}v=S;break e;case 3:S.flags=S.flags&-65537|128;case 0:if(S=x.payload,d=typeof S=="function"?S.call(w,v,d):S,d==null)break e;v=oe({},v,d);break e;case 2:bn=!0}}d=o.callback,d!==null&&(e.flags|=64,c&&(e.flags|=8192),c=i.callbacks,c===null?i.callbacks=[d]:c.push(d))}else c={lane:d,tag:o.tag,payload:o.payload,callback:o.callback,next:null},m===null?(r=m=c,s=v):m=m.next=c,u|=d;if(o=o.next,o===null){if(o=i.shared.pending,o===null)break;c=o,o=c.next,c.next=null,i.lastBaseUpdate=c,i.shared.pending=null}}while(!0);m===null&&(s=v),i.baseState=s,i.firstBaseUpdate=r,i.lastBaseUpdate=m,a===null&&(i.shared.lanes=0),Gn|=u,e.lanes=u,e.memoizedState=v}}function fp(e,t){if(typeof e!="function")throw Error(C(191,e));e.call(t)}function dp(e,t){var n=e.callbacks;if(n!==null)for(e.callbacks=null,e=0;e<n.length;e++)fp(n[e],t)}var Pl=Lt(null),hu=Lt(0);function xf(e,t){e=on,te(hu,e),te(Pl,t),on=e|t.baseLanes}function As(){te(hu,on),te(Pl,Pl.current)}function Sr(){on=hu.current,De(Pl),De(hu)}var dt=Lt(null),_t=null;function xn(e){var t=e.alternate;te(he,he.current&1),te(dt,e),_t===null&&(t===null||Pl.current!==null||t.memoizedState!==null)&&(_t=e)}function Ds(e){te(he,he.current),te(dt,e),_t===null&&(_t=e)}function pp(e){e.tag===22?(te(he,he.current),te(dt,e),_t===null&&(_t=e)):Cn(e)}function Cn(){te(he,he.current),te(dt,dt.current)}function it(e){De(dt),_t===e&&(_t=null),De(he)}var he=Lt(0);function vu(e){for(var t=e;t!==null;){if(t.tag===13){var n=t.memoizedState;if(n!==null&&(n=n.dehydrated,n===null||Zs(n)||Ks(n)))return t}else if(t.tag===19&&(t.memoizedProps.revealOrder==="forwards"||t.memoizedProps.revealOrder==="backwards"||t.memoizedProps.revealOrder==="unstable_legacy-backwards"||t.memoizedProps.revealOrder==="together")){if((t.flags&128)!==0)return t}else if(t.child!==null){t.child.return=t,t=t.child;continue}if(t===e)break;for(;t.sibling===null;){if(t.return===null||t.return===e)return null;t=t.return}t.sibling.return=t.return,t=t.sibling}return null}var ln=0,L=null,I=null,Se=null,yu=!1,Xl=!1,rl=!1,bu=0,Ki=0,$l=null,Th=0;function de(){throw Error(C(321))}function xr(e,t){if(t===null)return!1;for(var n=0;n<t.length&&n<e.length;n++)if(!ft(e[n],t[n]))return!1;return!0}function Cr(e,t,n,l,i,a){return ln=a,L=t,t.memoizedState=null,t.updateQueue=null,t.lanes=0,B.H=e===null||e.memoizedState===null?Yp:Or,rl=!1,a=n(l,i),rl=!1,Xl&&(a=mp(t,n,l,i)),gp(e),a}function gp(e){B.H=Ji;var t=I!==null&&I.next!==null;if(ln=0,Se=I=L=null,yu=!1,Ki=0,$l=null,t)throw Error(C(300));e===null||_e||(e=e.dependencies,e!==null&&gu(e)&&(_e=!0))}function mp(e,t,n,l){L=e;var i=0;do{if(Xl&&($l=null),Ki=0,Xl=!1,25<=i)throw Error(C(301));if(i+=1,Se=I=null,e.updateQueue!=null){var a=e.updateQueue;a.lastEffect=null,a.events=null,a.stores=null,a.memoCache!=null&&(a.memoCache.index=0)}B.H=Qp,a=t(n,l)}while(Xl);return a}function Fh(){var e=B.H,t=e.useState()[0];return t=typeof t.then=="function"?ra(t):t,e=e.useState()[0],(I!==null?I.memoizedState:null)!==e&&(L.flags|=1024),t}function _r(){var e=bu!==0;return bu=0,e}function Er(e,t,n){t.updateQueue=e.updateQueue,t.flags&=-2053,e.lanes&=~n}function wr(e){if(yu){for(e=e.memoizedState;e!==null;){var t=e.queue;t!==null&&(t.pending=null),e=e.next}yu=!1}ln=0,Se=I=L=null,Xl=!1,Ki=bu=0,$l=null}function Ye(){var e={memoizedState:null,baseState:null,baseQueue:null,queue:null,next:null};return Se===null?L.memoizedState=Se=e:Se=Se.next=e,Se}function ve(){if(I===null){var e=L.alternate;e=e!==null?e.memoizedState:null}else e=I.next;var t=Se===null?L.memoizedState:Se.next;if(t!==null)Se=t,I=e;else{if(e===null)throw L.alternate===null?Error(C(467)):Error(C(310));I=e,e={memoizedState:I.memoizedState,baseState:I.baseState,baseQueue:I.baseQueue,queue:I.queue,next:null},Se===null?L.memoizedState=Se=e:Se=Se.next=e}return Se}function qu(){return{lastEffect:null,events:null,stores:null,memoCache:null}}function ra(e){var t=Ki;return Ki+=1,$l===null&&($l=[]),e=sp($l,e,t),t=L,(Se===null?t.memoizedState:Se.next)===null&&(t=t.alternate,B.H=t===null||t.memoizedState===null?Yp:Or),e}function ju(e){if(e!==null&&typeof e=="object"){if(typeof e.then=="function")return ra(e);if(e.$$typeof===Jt)return He(e)}throw Error(C(438,String(e)))}function Mr(e){var t=null,n=L.updateQueue;if(n!==null&&(t=n.memoCache),t==null){var l=L.alternate;l!==null&&(l=l.updateQueue,l!==null&&(l=l.memoCache,l!=null&&(t={data:l.data.map(function(i){return i.slice()}),index:0})))}if(t==null&&(t={data:[],index:0}),n===null&&(n=qu(),L.updateQueue=n),n.memoCache=t,n=t.data[t.index],n===void 0)for(n=t.data[t.index]=Array(e),l=0;l<e;l++)n[l]=h0;return t.index++,n}function an(e,t){return typeof t=="function"?t(e):t}function Wa(e){var t=ve();return zr(t,I,e)}function zr(e,t,n){var l=e.queue;if(l===null)throw Error(C(311));l.lastRenderedReducer=n;var i=e.baseQueue,a=l.pending;if(a!==null){if(i!==null){var u=i.next;i.next=a.next,a.next=u}t.baseQueue=i=a,l.pending=null}if(a=e.baseState,i===null)e.memoizedState=a;else{t=i.next;var o=u=null,s=null,r=t,m=!1;do{var v=r.lane&-536870913;if(v!==r.lane?(q&v)===v:(ln&v)===v){var d=r.revertLane;if(d===0)s!==null&&(s=s.next={lane:0,revertLane:0,gesture:null,action:r.action,hasEagerState:r.hasEagerState,eagerState:r.eagerState,next:null}),v===Wl&&(m=!0);else if((ln&d)===d){r=r.next,d===Wl&&(m=!0);continue}else v={lane:0,revertLane:r.revertLane,gesture:null,action:r.action,hasEagerState:r.hasEagerState,eagerState:r.eagerState,next:null},s===null?(o=s=v,u=a):s=s.next=v,L.lanes|=d,Gn|=d;v=r.action,rl&&n(a,v),a=r.hasEagerState?r.eagerState:n(a,v)}else d={lane:v,revertLane:r.revertLane,gesture:r.gesture,action:r.action,hasEagerState:r.hasEagerState,eagerState:r.eagerState,next:null},s===null?(o=s=d,u=a):s=s.next=d,L.lanes|=v,Gn|=v;r=r.next}while(r!==null&&r!==t);if(s===null?u=a:s.next=o,!ft(a,e.memoizedState)&&(_e=!0,m&&(n=Yl,n!==null)))throw n;e.memoizedState=a,e.baseState=u,e.baseQueue=s,l.lastRenderedState=a}return i===null&&(l.lanes=0),[e.memoizedState,l.dispatch]}function ko(e){var t=ve(),n=t.queue;if(n===null)throw Error(C(311));n.lastRenderedReducer=e;var l=n.dispatch,i=n.pending,a=t.memoizedState;if(i!==null){n.pending=null;var u=i=i.next;do a=e(a,u.action),u=u.next;while(u!==i);ft(a,t.memoizedState)||(_e=!0),t.memoizedState=a,t.baseQueue===null&&(t.baseState=a),n.lastRenderedState=a}return[a,l]}function hp(e,t,n){var l=L,i=ve(),a=j;if(a){if(n===void 0)throw Error(C(407));n=n()}else n=t();var u=!ft((I||i).memoizedState,n);if(u&&(i.memoizedState=n,_e=!0),i=i.queue,Ar(bp.bind(null,l,i,e),[e]),i.getSnapshot!==t||u||Se!==null&&Se.memoizedState.tag&1){if(l.flags|=2048,Il(9,{destroy:void 0},yp.bind(null,l,i,n,t),null),ee===null)throw Error(C(349));a||(ln&127)!==0||vp(l,t,n)}return n}function vp(e,t,n){e.flags|=16384,e={getSnapshot:t,value:n},t=L.updateQueue,t===null?(t=qu(),L.updateQueue=t,t.stores=[e]):(n=t.stores,n===null?t.stores=[e]:n.push(e))}function yp(e,t,n,l){t.value=n,t.getSnapshot=l,Sp(t)&&xp(e)}function bp(e,t,n){return n(function(){Sp(t)&&xp(e)})}function Sp(e){var t=e.getSnapshot;e=e.value;try{var n=t();return!ft(e,n)}catch{return!0}}function xp(e){var t=gl(e,2);t!==null&&Je(t,e,2)}function Ts(e){var t=Ye();if(typeof e=="function"){var n=e;if(e=n(),rl){En(!0);try{n()}finally{En(!1)}}}return t.memoizedState=t.baseState=e,t.queue={pending:null,lanes:0,dispatch:null,lastRenderedReducer:an,lastRenderedState:e},t}function Cp(e,t,n,l){return e.baseState=n,zr(e,I,typeof l=="function"?l:an)}function Nh(e,t,n,l,i){if(Qu(e))throw Error(C(485));if(e=t.action,e!==null){var a={payload:i,action:e,next:null,isTransition:!0,status:"pending",value:null,reason:null,listeners:[],then:function(u){a.listeners.push(u)}};B.T!==null?n(!0):a.isTransition=!1,l(a),n=t.pending,n===null?(a.next=t.pending=a,_p(t,a)):(a.next=n.next,t.pending=n.next=a)}}function _p(e,t){var n=t.action,l=t.payload,i=e.state;if(t.isTransition){var a=B.T,u={};B.T=u;try{var o=n(i,l),s=B.S;s!==null&&s(u,o),Cf(e,t,o)}catch(r){Fs(e,t,r)}finally{a!==null&&u.types!==null&&(a.types=u.types),B.T=a}}else try{a=n(i,l),Cf(e,t,a)}catch(r){Fs(e,t,r)}}function Cf(e,t,n){n!==null&&typeof n=="object"&&typeof n.then=="function"?n.then(function(l){_f(e,t,l)},function(l){return Fs(e,t,l)}):_f(e,t,n)}function _f(e,t,n){t.status="fulfilled",t.value=n,Ep(t),e.state=n,t=e.pending,t!==null&&(n=t.next,n===t?e.pending=null:(n=n.next,t.next=n,_p(e,n)))}function Fs(e,t,n){var l=e.pending;if(e.pending=null,l!==null){l=l.next;do t.status="rejected",t.reason=n,Ep(t),t=t.next;while(t!==l)}e.action=null}function Ep(e){e=e.listeners;for(var t=0;t<e.length;t++)(0,e[t])()}function wp(e,t){return t}function Ef(e,t){if(j){var n=ee.formState;if(n!==null){e:{var l=L;if(j){if(ue){t:{for(var i=ue,a=Ct;i.nodeType!==8;){if(!a){i=null;break t}if(i=Et(i.nextSibling),i===null){i=null;break t}}a=i.data,i=a==="F!"||a==="F"?i:null}if(i){ue=Et(i.nextSibling),l=i.data==="F!";break e}}Ln(l)}l=!1}l&&(t=n[0])}}return n=Ye(),n.memoizedState=n.baseState=t,l={pending:null,lanes:0,dispatch:null,lastRenderedReducer:wp,lastRenderedState:t},n.queue=l,n=Gp.bind(null,L,l),l.dispatch=n,l=Ts(!1),a=Nr.bind(null,L,!1,l.queue),l=Ye(),i={state:t,dispatch:null,action:e,pending:null},l.queue=i,n=Nh.bind(null,L,i,a,n),i.dispatch=n,l.memoizedState=e,[t,n,!1]}function wf(e){var t=ve();return Mp(t,I,e)}function Mp(e,t,n){if(t=zr(e,t,wp)[0],e=Wa(an)[0],typeof t=="object"&&t!==null&&typeof t.then=="function")try{var l=ra(t)}catch(u){throw u===si?Gu:u}else l=t;t=ve();var i=t.queue,a=i.dispatch;return n!==t.memoizedState&&(L.flags|=2048,Il(9,{destroy:void 0},Oh.bind(null,i,n),null)),[l,a,e]}function Oh(e,t){e.action=t}function Mf(e){var t=ve(),n=I;if(n!==null)return Mp(t,n,e);ve(),t=t.memoizedState,n=ve();var l=n.queue.dispatch;return n.memoizedState=e,[t,l,!1]}function Il(e,t,n,l){return e={tag:e,create:n,deps:l,inst:t,next:null},t=L.updateQueue,t===null&&(t=qu(),L.updateQueue=t),n=t.lastEffect,n===null?t.lastEffect=e.next=e:(l=n.next,n.next=e,e.next=l,t.lastEffect=e),e}function zp(){return ve().memoizedState}function Pa(e,t,n,l){var i=Ye();L.flags|=e,i.memoizedState=Il(1|t,{destroy:void 0},n,l===void 0?null:l)}function Yu(e,t,n,l){var i=ve();l=l===void 0?null:l;var a=i.memoizedState.inst;I!==null&&l!==null&&xr(l,I.memoizedState.deps)?i.memoizedState=Il(t,a,n,l):(L.flags|=e,i.memoizedState=Il(1|t,a,n,l))}function zf(e,t){Pa(8390656,8,e,t)}function Ar(e,t){Yu(2048,8,e,t)}function Bh(e){L.flags|=4;var t=L.updateQueue;if(t===null)t=qu(),L.updateQueue=t,t.events=[e];else{var n=t.events;n===null?t.events=[e]:n.push(e)}}function Ap(e){var t=ve().memoizedState;return Bh({ref:t,nextImpl:e}),function(){if(($&2)!==0)throw Error(C(440));return t.impl.apply(void 0,arguments)}}function Dp(e,t){return Yu(4,2,e,t)}function Tp(e,t){return Yu(4,4,e,t)}function Fp(e,t){if(typeof t=="function"){e=e();var n=t(e);return function(){typeof n=="function"?n():t(null)}}if(t!=null)return e=e(),t.current=e,function(){t.current=null}}function Np(e,t,n){n=n!=null?n.concat([e]):null,Yu(4,4,Fp.bind(null,t,e),n)}function Dr(){}function Op(e,t){var n=ve();t=t===void 0?null:t;var l=n.memoizedState;return t!==null&&xr(t,l[1])?l[0]:(n.memoizedState=[e,t],e)}function Bp(e,t){var n=ve();t=t===void 0?null:t;var l=n.memoizedState;if(t!==null&&xr(t,l[1]))return l[0];if(l=e(),rl){En(!0);try{e()}finally{En(!1)}}return n.memoizedState=[l,t],l}function Tr(e,t,n){return n===void 0||(ln&1073741824)!==0&&(q&261930)===0?e.memoizedState=t:(e.memoizedState=n,e=Cg(),L.lanes|=e,Gn|=e,n)}function Hp(e,t,n,l){return ft(n,t)?n:Pl.current!==null?(e=Tr(e,n,l),ft(e,t)||(_e=!0),e):(ln&42)===0||(ln&1073741824)!==0&&(q&261930)===0?(_e=!0,e.memoizedState=n):(e=Cg(),L.lanes|=e,Gn|=e,t)}function Rp(e,t,n,l,i){var a=Z.p;Z.p=a!==0&&8>a?a:8;var u=B.T,o={};B.T=o,Nr(e,!1,t,n);try{var s=i(),r=B.S;if(r!==null&&r(o,s),s!==null&&typeof s=="object"&&typeof s.then=="function"){var m=Dh(s,l);Ri(e,t,m,ct(e))}else Ri(e,t,l,ct(e))}catch(v){Ri(e,t,{then:function(){},status:"rejected",reason:v},ct())}finally{Z.p=a,u!==null&&o.types!==null&&(u.types=o.types),B.T=u}}function Hh(){}function Ns(e,t,n,l){if(e.tag!==5)throw Error(C(476));var i=Up(e).queue;Rp(e,i,t,tl,n===null?Hh:function(){return Vp(e),n(l)})}function Up(e){var t=e.memoizedState;if(t!==null)return t;t={memoizedState:tl,baseState:tl,baseQueue:null,queue:{pending:null,lanes:0,dispatch:null,lastRenderedReducer:an,lastRenderedState:tl},next:null};var n={};return t.next={memoizedState:n,baseState:n,baseQueue:null,queue:{pending:null,lanes:0,dispatch:null,lastRenderedReducer:an,lastRenderedState:n},next:null},e.memoizedState=t,e=e.alternate,e!==null&&(e.memoizedState=t),t}function Vp(e){var t=Up(e);t.next===null&&(t=e.alternate.memoizedState),Ri(e,t.next.queue,{},ct())}function Fr(){return He(Ii)}function Lp(){return ve().memoizedState}function kp(){return ve().memoizedState}function Rh(e){for(var t=e.return;t!==null;){switch(t.tag){case 24:case 3:var n=ct();e=Fn(n);var l=Nn(t,e,n);l!==null&&(Je(l,t,n),Oi(l,t,n)),t={cache:hr()},e.payload=t;return}t=t.return}}function Uh(e,t,n){var l=ct();n={lane:l,revertLane:0,gesture:null,action:n,hasEagerState:!1,eagerState:null,next:null},Qu(e)?qp(t,n):(n=dr(e,t,n,l),n!==null&&(Je(n,e,l),jp(n,t,l)))}function Gp(e,t,n){var l=ct();Ri(e,t,n,l)}function Ri(e,t,n,l){var i={lane:l,revertLane:0,gesture:null,action:n,hasEagerState:!1,eagerState:null,next:null};if(Qu(e))qp(t,i);else{var a=e.alternate;if(e.lanes===0&&(a===null||a.lanes===0)&&(a=t.lastRenderedReducer,a!==null))try{var u=t.lastRenderedState,o=a(u,n);if(i.hasEagerState=!0,i.eagerState=o,ft(o,u))return ku(e,t,i,0),ee===null&&Lu(),!1}catch{}finally{}if(n=dr(e,t,i,l),n!==null)return Je(n,e,l),jp(n,t,l),!0}return!1}function Nr(e,t,n,l){if(l={lane:2,revertLane:Gr(),gesture:null,action:l,hasEagerState:!1,eagerState:null,next:null},Qu(e)){if(t)throw Error(C(479))}else t=dr(e,n,l,2),t!==null&&Je(t,e,2)}function Qu(e){var t=e.alternate;return e===L||t!==null&&t===L}function qp(e,t){Xl=yu=!0;var n=e.pending;n===null?t.next=t:(t.next=n.next,n.next=t),e.pending=t}function jp(e,t,n){if((n&4194048)!==0){var l=t.lanes;l&=e.pendingLanes,n|=l,t.lanes=n,Ad(e,n)}}var Ji={readContext:He,use:ju,useCallback:de,useContext:de,useEffect:de,useImperativeHandle:de,useLayoutEffect:de,useInsertionEffect:de,useMemo:de,useReducer:de,useRef:de,useState:de,useDebugValue:de,useDeferredValue:de,useTransition:de,useSyncExternalStore:de,useId:de,useHostTransitionStatus:de,useFormState:de,useActionState:de,useOptimistic:de,useMemoCache:de,useCacheRefresh:de};Ji.useEffectEvent=de;var Yp={readContext:He,use:ju,useCallback:function(e,t){return Ye().memoizedState=[e,t===void 0?null:t],e},useContext:He,useEffect:zf,useImperativeHandle:function(e,t,n){n=n!=null?n.concat([e]):null,Pa(4194308,4,Fp.bind(null,t,e),n)},useLayoutEffect:function(e,t){return Pa(4194308,4,e,t)},useInsertionEffect:function(e,t){Pa(4,2,e,t)},useMemo:function(e,t){var n=Ye();t=t===void 0?null:t;var l=e();if(rl){En(!0);try{e()}finally{En(!1)}}return n.memoizedState=[l,t],l},useReducer:function(e,t,n){var l=Ye();if(n!==void 0){var i=n(t);if(rl){En(!0);try{n(t)}finally{En(!1)}}}else i=t;return l.memoizedState=l.baseState=i,e={pending:null,lanes:0,dispatch:null,lastRenderedReducer:e,lastRenderedState:i},l.queue=e,e=e.dispatch=Uh.bind(null,L,e),[l.memoizedState,e]},useRef:function(e){var t=Ye();return e={current:e},t.memoizedState=e},useState:function(e){e=Ts(e);var t=e.queue,n=Gp.bind(null,L,t);return t.dispatch=n,[e.memoizedState,n]},useDebugValue:Dr,useDeferredValue:function(e,t){var n=Ye();return Tr(n,e,t)},useTransition:function(){var e=Ts(!1);return e=Rp.bind(null,L,e.queue,!0,!1),Ye().memoizedState=e,[!1,e]},useSyncExternalStore:function(e,t,n){var l=L,i=Ye();if(j){if(n===void 0)throw Error(C(407));n=n()}else{if(n=t(),ee===null)throw Error(C(349));(q&127)!==0||vp(l,t,n)}i.memoizedState=n;var a={value:n,getSnapshot:t};return i.queue=a,zf(bp.bind(null,l,a,e),[e]),l.flags|=2048,Il(9,{destroy:void 0},yp.bind(null,l,a,n,t),null),n},useId:function(){var e=Ye(),t=ee.identifierPrefix;if(j){var n=Rt,l=Ht;n=(l&~(1<<32-rt(l)-1)).toString(32)+n,t="_"+t+"R_"+n,n=bu++,0<n&&(t+="H"+n.toString(32)),t+="_"}else n=Th++,t="_"+t+"r_"+n.toString(32)+"_";return e.memoizedState=t},useHostTransitionStatus:Fr,useFormState:Ef,useActionState:Ef,useOptimistic:function(e){var t=Ye();t.memoizedState=t.baseState=e;var n={pending:null,lanes:0,dispatch:null,lastRenderedReducer:null,lastRenderedState:null};return t.queue=n,t=Nr.bind(null,L,!0,n),n.dispatch=t,[e,t]},useMemoCache:Mr,useCacheRefresh:function(){return Ye().memoizedState=Rh.bind(null,L)},useEffectEvent:function(e){var t=Ye(),n={impl:e};return t.memoizedState=n,function(){if(($&2)!==0)throw Error(C(440));return n.impl.apply(void 0,arguments)}}},Or={readContext:He,use:ju,useCallback:Op,useContext:He,useEffect:Ar,useImperativeHandle:Np,useInsertionEffect:Dp,useLayoutEffect:Tp,useMemo:Bp,useReducer:Wa,useRef:zp,useState:function(){return Wa(an)},useDebugValue:Dr,useDeferredValue:function(e,t){var n=ve();return Hp(n,I.memoizedState,e,t)},useTransition:function(){var e=Wa(an)[0],t=ve().memoizedState;return[typeof e=="boolean"?e:ra(e),t]},useSyncExternalStore:hp,useId:Lp,useHostTransitionStatus:Fr,useFormState:wf,useActionState:wf,useOptimistic:function(e,t){var n=ve();return Cp(n,I,e,t)},useMemoCache:Mr,useCacheRefresh:kp};Or.useEffectEvent=Ap;var Qp={readContext:He,use:ju,useCallback:Op,useContext:He,useEffect:Ar,useImperativeHandle:Np,useInsertionEffect:Dp,useLayoutEffect:Tp,useMemo:Bp,useReducer:ko,useRef:zp,useState:function(){return ko(an)},useDebugValue:Dr,useDeferredValue:function(e,t){var n=ve();return I===null?Tr(n,e,t):Hp(n,I.memoizedState,e,t)},useTransition:function(){var e=ko(an)[0],t=ve().memoizedState;return[typeof e=="boolean"?e:ra(e),t]},useSyncExternalStore:hp,useId:Lp,useHostTransitionStatus:Fr,useFormState:Mf,useActionState:Mf,useOptimistic:function(e,t){var n=ve();return I!==null?Cp(n,I,e,t):(n.baseState=e,[e,n.queue.dispatch])},useMemoCache:Mr,useCacheRefresh:kp};Qp.useEffectEvent=Ap;function Go(e,t,n,l){t=e.memoizedState,n=n(l,t),n=n==null?t:oe({},t,n),e.memoizedState=n,e.lanes===0&&(e.updateQueue.baseState=n)}var Os={enqueueSetState:function(e,t,n){e=e._reactInternals;var l=ct(),i=Fn(l);i.payload=t,n!=null&&(i.callback=n),t=Nn(e,i,l),t!==null&&(Je(t,e,l),Oi(t,e,l))},enqueueReplaceState:function(e,t,n){e=e._reactInternals;var l=ct(),i=Fn(l);i.tag=1,i.payload=t,n!=null&&(i.callback=n),t=Nn(e,i,l),t!==null&&(Je(t,e,l),Oi(t,e,l))},enqueueForceUpdate:function(e,t){e=e._reactInternals;var n=ct(),l=Fn(n);l.tag=2,t!=null&&(l.callback=t),t=Nn(e,l,n),t!==null&&(Je(t,e,n),Oi(t,e,n))}};function Af(e,t,n,l,i,a,u){return e=e.stateNode,typeof e.shouldComponentUpdate=="function"?e.shouldComponentUpdate(l,a,u):t.prototype&&t.prototype.isPureReactComponent?!Qi(n,l)||!Qi(i,a):!0}function Df(e,t,n,l){e=t.state,typeof t.componentWillReceiveProps=="function"&&t.componentWillReceiveProps(n,l),typeof t.UNSAFE_componentWillReceiveProps=="function"&&t.UNSAFE_componentWillReceiveProps(n,l),t.state!==e&&Os.enqueueReplaceState(t,t.state,null)}function cl(e,t){var n=t;if("ref"in t){n={};for(var l in t)l!=="ref"&&(n[l]=t[l])}if(e=e.defaultProps){n===t&&(n=oe({},n));for(var i in e)n[i]===void 0&&(n[i]=e[i])}return n}function Xp(e){fu(e)}function $p(e){console.error(e)}function Zp(e){fu(e)}function Su(e,t){try{var n=e.onUncaughtError;n(t.value,{componentStack:t.stack})}catch(l){setTimeout(function(){throw l})}}function Tf(e,t,n){try{var l=e.onCaughtError;l(n.value,{componentStack:n.stack,errorBoundary:t.tag===1?t.stateNode:null})}catch(i){setTimeout(function(){throw i})}}function Bs(e,t,n){return n=Fn(n),n.tag=3,n.payload={element:null},n.callback=function(){Su(e,t)},n}function Kp(e){return e=Fn(e),e.tag=3,e}function Jp(e,t,n,l){var i=n.type.getDerivedStateFromError;if(typeof i=="function"){var a=l.value;e.payload=function(){return i(a)},e.callback=function(){Tf(t,n,l)}}var u=n.stateNode;u!==null&&typeof u.componentDidCatch=="function"&&(e.callback=function(){Tf(t,n,l),typeof i!="function"&&(On===null?On=new Set([this]):On.add(this));var o=l.stack;this.componentDidCatch(l.value,{componentStack:o!==null?o:""})})}function Vh(e,t,n,l,i){if(n.flags|=32768,l!==null&&typeof l=="object"&&typeof l.then=="function"){if(t=n.alternate,t!==null&&oi(t,n,i,!0),n=dt.current,n!==null){switch(n.tag){case 31:case 13:return _t===null?wu():n.alternate===null&&pe===0&&(pe=3),n.flags&=-257,n.flags|=65536,n.lanes=i,l===mu?n.flags|=16384:(t=n.updateQueue,t===null?n.updateQueue=new Set([l]):t.add(l),Po(e,l,i)),!1;case 22:return n.flags|=65536,l===mu?n.flags|=16384:(t=n.updateQueue,t===null?(t={transitions:null,markerInstances:null,retryQueue:new Set([l])},n.updateQueue=t):(n=t.retryQueue,n===null?t.retryQueue=new Set([l]):n.add(l)),Po(e,l,i)),!1}throw Error(C(435,n.tag))}return Po(e,l,i),wu(),!1}if(j)return t=dt.current,t!==null?((t.flags&65536)===0&&(t.flags|=256),t.flags|=65536,t.lanes=i,l!==xs&&(e=Error(C(422),{cause:l}),$i(xt(e,n)))):(l!==xs&&(t=Error(C(423),{cause:l}),$i(xt(t,n))),e=e.current.alternate,e.flags|=65536,i&=-i,e.lanes|=i,l=xt(l,n),i=Bs(e.stateNode,l,i),Lo(e,i),pe!==4&&(pe=2)),!1;var a=Error(C(520),{cause:l});if(a=xt(a,n),Li===null?Li=[a]:Li.push(a),pe!==4&&(pe=2),t===null)return!0;l=xt(l,n),n=t;do{switch(n.tag){case 3:return n.flags|=65536,e=i&-i,n.lanes|=e,e=Bs(n.stateNode,l,e),Lo(n,e),!1;case 1:if(t=n.type,a=n.stateNode,(n.flags&128)===0&&(typeof t.getDerivedStateFromError=="function"||a!==null&&typeof a.componentDidCatch=="function"&&(On===null||!On.has(a))))return n.flags|=65536,i&=-i,n.lanes|=i,i=Kp(i),Jp(i,e,n,l),Lo(n,i),!1}n=n.return}while(n!==null);return!1}var Br=Error(C(461)),_e=!1;function Ne(e,t,n,l){t.child=e===null?cp(t,null,n,l):sl(t,e.child,n,l)}function Ff(e,t,n,l,i){n=n.render;var a=t.ref;if("ref"in l){var u={};for(var o in l)o!=="ref"&&(u[o]=l[o])}else u=l;return ol(t),l=Cr(e,t,n,u,a,i),o=_r(),e!==null&&!_e?(Er(e,t,i),un(e,t,i)):(j&&o&&gr(t),t.flags|=1,Ne(e,t,l,i),t.child)}function Nf(e,t,n,l,i){if(e===null){var a=n.type;return typeof a=="function"&&!pr(a)&&a.defaultProps===void 0&&n.compare===null?(t.tag=15,t.type=a,Wp(e,t,a,l,i)):(e=Ka(n.type,null,l,t,t.mode,i),e.ref=t.ref,e.return=t,t.child=e)}if(a=e.child,!Hr(e,i)){var u=a.memoizedProps;if(n=n.compare,n=n!==null?n:Qi,n(u,l)&&e.ref===t.ref)return un(e,t,i)}return t.flags|=1,e=It(a,l),e.ref=t.ref,e.return=t,t.child=e}function Wp(e,t,n,l,i){if(e!==null){var a=e.memoizedProps;if(Qi(a,l)&&e.ref===t.ref)if(_e=!1,t.pendingProps=l=a,Hr(e,i))(e.flags&131072)!==0&&(_e=!0);else return t.lanes=e.lanes,un(e,t,i)}return Hs(e,t,n,l,i)}function Pp(e,t,n,l){var i=l.children,a=e!==null?e.memoizedState:null;if(e===null&&t.stateNode===null&&(t.stateNode={_visibility:1,_pendingMarkers:null,_retryCache:null,_transitions:null}),l.mode==="hidden"){if((t.flags&128)!==0){if(a=a!==null?a.baseLanes|n:n,e!==null){for(l=t.child=e.child,i=0;l!==null;)i=i|l.lanes|l.childLanes,l=l.sibling;l=i&~a}else l=0,t.child=null;return Of(e,t,a,n,l)}if((n&536870912)!==0)t.memoizedState={baseLanes:0,cachePool:null},e!==null&&Ja(t,a!==null?a.cachePool:null),a!==null?xf(t,a):As(),pp(t);else return l=t.lanes=536870912,Of(e,t,a!==null?a.baseLanes|n:n,n,l)}else a!==null?(Ja(t,a.cachePool),xf(t,a),Cn(t),t.memoizedState=null):(e!==null&&Ja(t,null),As(),Cn(t));return Ne(e,t,i,n),t.child}function zi(e,t){return e!==null&&e.tag===22||t.stateNode!==null||(t.stateNode={_visibility:1,_pendingMarkers:null,_retryCache:null,_transitions:null}),t.sibling}function Of(e,t,n,l,i){var a=vr();return a=a===null?null:{parent:Ce._currentValue,pool:a},t.memoizedState={baseLanes:n,cachePool:a},e!==null&&Ja(t,null),As(),pp(t),e!==null&&oi(e,t,l,!0),t.childLanes=i,null}function Ia(e,t){return t=xu({mode:t.mode,children:t.children},e.mode),t.ref=e.ref,e.child=t,t.return=e,t}function Bf(e,t,n){return sl(t,e.child,null,n),e=Ia(t,t.pendingProps),e.flags|=2,it(t),t.memoizedState=null,e}function Lh(e,t,n){var l=t.pendingProps,i=(t.flags&128)!==0;if(t.flags&=-129,e===null){if(j){if(l.mode==="hidden")return e=Ia(t,l),t.lanes=536870912,zi(null,e);if(Ds(t),(e=ue)?(e=Yg(e,Ct),e=e!==null&&e.data==="&"?e:null,e!==null&&(t.memoizedState={dehydrated:e,treeContext:Vn!==null?{id:Ht,overflow:Rt}:null,retryLane:536870912,hydrationErrors:null},n=lp(e),n.return=t,t.child=n,Be=t,ue=null)):e=null,e===null)throw Ln(t);return t.lanes=536870912,null}return Ia(t,l)}var a=e.memoizedState;if(a!==null){var u=a.dehydrated;if(Ds(t),i)if(t.flags&256)t.flags&=-257,t=Bf(e,t,n);else if(t.memoizedState!==null)t.child=e.child,t.flags|=128,t=null;else throw Error(C(558));else if(_e||oi(e,t,n,!1),i=(n&e.childLanes)!==0,_e||i){if(l=ee,l!==null&&(u=Dd(l,n),u!==0&&u!==a.retryLane))throw a.retryLane=u,gl(e,u),Je(l,e,u),Br;wu(),t=Bf(e,t,n)}else e=a.treeContext,ue=Et(u.nextSibling),Be=t,j=!0,Tn=null,Ct=!1,e!==null&&ap(t,e),t=Ia(t,l),t.flags|=4096;return t}return e=It(e.child,{mode:l.mode,children:l.children}),e.ref=t.ref,t.child=e,e.return=t,e}function eu(e,t){var n=t.ref;if(n===null)e!==null&&e.ref!==null&&(t.flags|=4194816);else{if(typeof n!="function"&&typeof n!="object")throw Error(C(284));(e===null||e.ref!==n)&&(t.flags|=4194816)}}function Hs(e,t,n,l,i){return ol(t),n=Cr(e,t,n,l,void 0,i),l=_r(),e!==null&&!_e?(Er(e,t,i),un(e,t,i)):(j&&l&&gr(t),t.flags|=1,Ne(e,t,n,i),t.child)}function Hf(e,t,n,l,i,a){return ol(t),t.updateQueue=null,n=mp(t,l,n,i),gp(e),l=_r(),e!==null&&!_e?(Er(e,t,a),un(e,t,a)):(j&&l&&gr(t),t.flags|=1,Ne(e,t,n,a),t.child)}function Rf(e,t,n,l,i){if(ol(t),t.stateNode===null){var a=Ul,u=n.contextType;typeof u=="object"&&u!==null&&(a=He(u)),a=new n(l,a),t.memoizedState=a.state!==null&&a.state!==void 0?a.state:null,a.updater=Os,t.stateNode=a,a._reactInternals=t,a=t.stateNode,a.props=l,a.state=t.memoizedState,a.refs={},br(t),u=n.contextType,a.context=typeof u=="object"&&u!==null?He(u):Ul,a.state=t.memoizedState,u=n.getDerivedStateFromProps,typeof u=="function"&&(Go(t,n,u,l),a.state=t.memoizedState),typeof n.getDerivedStateFromProps=="function"||typeof a.getSnapshotBeforeUpdate=="function"||typeof a.UNSAFE_componentWillMount!="function"&&typeof a.componentWillMount!="function"||(u=a.state,typeof a.componentWillMount=="function"&&a.componentWillMount(),typeof a.UNSAFE_componentWillMount=="function"&&a.UNSAFE_componentWillMount(),u!==a.state&&Os.enqueueReplaceState(a,a.state,null),Hi(t,l,a,i),Bi(),a.state=t.memoizedState),typeof a.componentDidMount=="function"&&(t.flags|=4194308),l=!0}else if(e===null){a=t.stateNode;var o=t.memoizedProps,s=cl(n,o);a.props=s;var r=a.context,m=n.contextType;u=Ul,typeof m=="object"&&m!==null&&(u=He(m));var v=n.getDerivedStateFromProps;m=typeof v=="function"||typeof a.getSnapshotBeforeUpdate=="function",o=t.pendingProps!==o,m||typeof a.UNSAFE_componentWillReceiveProps!="function"&&typeof a.componentWillReceiveProps!="function"||(o||r!==u)&&Df(t,a,l,u),bn=!1;var d=t.memoizedState;a.state=d,Hi(t,l,a,i),Bi(),r=t.memoizedState,o||d!==r||bn?(typeof v=="function"&&(Go(t,n,v,l),r=t.memoizedState),(s=bn||Af(t,n,s,l,d,r,u))?(m||typeof a.UNSAFE_componentWillMount!="function"&&typeof a.componentWillMount!="function"||(typeof a.componentWillMount=="function"&&a.componentWillMount(),typeof a.UNSAFE_componentWillMount=="function"&&a.UNSAFE_componentWillMount()),typeof a.componentDidMount=="function"&&(t.flags|=4194308)):(typeof a.componentDidMount=="function"&&(t.flags|=4194308),t.memoizedProps=l,t.memoizedState=r),a.props=l,a.state=r,a.context=u,l=s):(typeof a.componentDidMount=="function"&&(t.flags|=4194308),l=!1)}else{a=t.stateNode,Ms(e,t),u=t.memoizedProps,m=cl(n,u),a.props=m,v=t.pendingProps,d=a.context,r=n.contextType,s=Ul,typeof r=="object"&&r!==null&&(s=He(r)),o=n.getDerivedStateFromProps,(r=typeof o=="function"||typeof a.getSnapshotBeforeUpdate=="function")||typeof a.UNSAFE_componentWillReceiveProps!="function"&&typeof a.componentWillReceiveProps!="function"||(u!==v||d!==s)&&Df(t,a,l,s),bn=!1,d=t.memoizedState,a.state=d,Hi(t,l,a,i),Bi();var c=t.memoizedState;u!==v||d!==c||bn||e!==null&&e.dependencies!==null&&gu(e.dependencies)?(typeof o=="function"&&(Go(t,n,o,l),c=t.memoizedState),(m=bn||Af(t,n,m,l,d,c,s)||e!==null&&e.dependencies!==null&&gu(e.dependencies))?(r||typeof a.UNSAFE_componentWillUpdate!="function"&&typeof a.componentWillUpdate!="function"||(typeof a.componentWillUpdate=="function"&&a.componentWillUpdate(l,c,s),typeof a.UNSAFE_componentWillUpdate=="function"&&a.UNSAFE_componentWillUpdate(l,c,s)),typeof a.componentDidUpdate=="function"&&(t.flags|=4),typeof a.getSnapshotBeforeUpdate=="function"&&(t.flags|=1024)):(typeof a.componentDidUpdate!="function"||u===e.memoizedProps&&d===e.memoizedState||(t.flags|=4),typeof a.getSnapshotBeforeUpdate!="function"||u===e.memoizedProps&&d===e.memoizedState||(t.flags|=1024),t.memoizedProps=l,t.memoizedState=c),a.props=l,a.state=c,a.context=s,l=m):(typeof a.componentDidUpdate!="function"||u===e.memoizedProps&&d===e.memoizedState||(t.flags|=4),typeof a.getSnapshotBeforeUpdate!="function"||u===e.memoizedProps&&d===e.memoizedState||(t.flags|=1024),l=!1)}return a=l,eu(e,t),l=(t.flags&128)!==0,a||l?(a=t.stateNode,n=l&&typeof n.getDerivedStateFromError!="function"?null:a.render(),t.flags|=1,e!==null&&l?(t.child=sl(t,e.child,null,i),t.child=sl(t,null,n,i)):Ne(e,t,n,i),t.memoizedState=a.state,e=t.child):e=un(e,t,i),e}function Uf(e,t,n,l){return ul(),t.flags|=256,Ne(e,t,n,l),t.child}var qo={dehydrated:null,treeContext:null,retryLane:0,hydrationErrors:null};function jo(e){return{baseLanes:e,cachePool:op()}}function Yo(e,t,n){return e=e!==null?e.childLanes&~n:0,t&&(e|=ut),e}function Ip(e,t,n){var l=t.pendingProps,i=!1,a=(t.flags&128)!==0,u;if((u=a)||(u=e!==null&&e.memoizedState===null?!1:(he.current&2)!==0),u&&(i=!0,t.flags&=-129),u=(t.flags&32)!==0,t.flags&=-33,e===null){if(j){if(i?xn(t):Cn(t),(e=ue)?(e=Yg(e,Ct),e=e!==null&&e.data!=="&"?e:null,e!==null&&(t.memoizedState={dehydrated:e,treeContext:Vn!==null?{id:Ht,overflow:Rt}:null,retryLane:536870912,hydrationErrors:null},n=lp(e),n.return=t,t.child=n,Be=t,ue=null)):e=null,e===null)throw Ln(t);return Ks(e)?t.lanes=32:t.lanes=536870912,null}var o=l.children;return l=l.fallback,i?(Cn(t),i=t.mode,o=xu({mode:"hidden",children:o},i),l=nl(l,i,n,null),o.return=t,l.return=t,o.sibling=l,t.child=o,l=t.child,l.memoizedState=jo(n),l.childLanes=Yo(e,u,n),t.memoizedState=qo,zi(null,l)):(xn(t),Rs(t,o))}var s=e.memoizedState;if(s!==null&&(o=s.dehydrated,o!==null)){if(a)t.flags&256?(xn(t),t.flags&=-257,t=Qo(e,t,n)):t.memoizedState!==null?(Cn(t),t.child=e.child,t.flags|=128,t=null):(Cn(t),o=l.fallback,i=t.mode,l=xu({mode:"visible",children:l.children},i),o=nl(o,i,n,null),o.flags|=2,l.return=t,o.return=t,l.sibling=o,t.child=l,sl(t,e.child,null,n),l=t.child,l.memoizedState=jo(n),l.childLanes=Yo(e,u,n),t.memoizedState=qo,t=zi(null,l));else if(xn(t),Ks(o)){if(u=o.nextSibling&&o.nextSibling.dataset,u)var r=u.dgst;u=r,l=Error(C(419)),l.stack="",l.digest=u,$i({value:l,source:null,stack:null}),t=Qo(e,t,n)}else if(_e||oi(e,t,n,!1),u=(n&e.childLanes)!==0,_e||u){if(u=ee,u!==null&&(l=Dd(u,n),l!==0&&l!==s.retryLane))throw s.retryLane=l,gl(e,l),Je(u,e,l),Br;Zs(o)||wu(),t=Qo(e,t,n)}else Zs(o)?(t.flags|=192,t.child=e.child,t=null):(e=s.treeContext,ue=Et(o.nextSibling),Be=t,j=!0,Tn=null,Ct=!1,e!==null&&ap(t,e),t=Rs(t,l.children),t.flags|=4096);return t}return i?(Cn(t),o=l.fallback,i=t.mode,s=e.child,r=s.sibling,l=It(s,{mode:"hidden",children:l.children}),l.subtreeFlags=s.subtreeFlags&65011712,r!==null?o=It(r,o):(o=nl(o,i,n,null),o.flags|=2),o.return=t,l.return=t,l.sibling=o,t.child=l,zi(null,l),l=t.child,o=e.child.memoizedState,o===null?o=jo(n):(i=o.cachePool,i!==null?(s=Ce._currentValue,i=i.parent!==s?{parent:s,pool:s}:i):i=op(),o={baseLanes:o.baseLanes|n,cachePool:i}),l.memoizedState=o,l.childLanes=Yo(e,u,n),t.memoizedState=qo,zi(e.child,l)):(xn(t),n=e.child,e=n.sibling,n=It(n,{mode:"visible",children:l.children}),n.return=t,n.sibling=null,e!==null&&(u=t.deletions,u===null?(t.deletions=[e],t.flags|=16):u.push(e)),t.child=n,t.memoizedState=null,n)}function Rs(e,t){return t=xu({mode:"visible",children:t},e.mode),t.return=e,e.child=t}function xu(e,t){return e=at(22,e,null,t),e.lanes=0,e}function Qo(e,t,n){return sl(t,e.child,null,n),e=Rs(t,t.pendingProps.children),e.flags|=2,t.memoizedState=null,e}function Vf(e,t,n){e.lanes|=t;var l=e.alternate;l!==null&&(l.lanes|=t),_s(e.return,t,n)}function Xo(e,t,n,l,i,a){var u=e.memoizedState;u===null?e.memoizedState={isBackwards:t,rendering:null,renderingStartTime:0,last:l,tail:n,tailMode:i,treeForkCount:a}:(u.isBackwards=t,u.rendering=null,u.renderingStartTime=0,u.last=l,u.tail=n,u.tailMode=i,u.treeForkCount=a)}function eg(e,t,n){var l=t.pendingProps,i=l.revealOrder,a=l.tail;l=l.children;var u=he.current,o=(u&2)!==0;if(o?(u=u&1|2,t.flags|=128):u&=1,te(he,u),Ne(e,t,l,n),l=j?Xi:0,!o&&e!==null&&(e.flags&128)!==0)e:for(e=t.child;e!==null;){if(e.tag===13)e.memoizedState!==null&&Vf(e,n,t);else if(e.tag===19)Vf(e,n,t);else if(e.child!==null){e.child.return=e,e=e.child;continue}if(e===t)break e;for(;e.sibling===null;){if(e.return===null||e.return===t)break e;e=e.return}e.sibling.return=e.return,e=e.sibling}switch(i){case"forwards":for(n=t.child,i=null;n!==null;)e=n.alternate,e!==null&&vu(e)===null&&(i=n),n=n.sibling;n=i,n===null?(i=t.child,t.child=null):(i=n.sibling,n.sibling=null),Xo(t,!1,i,n,a,l);break;case"backwards":case"unstable_legacy-backwards":for(n=null,i=t.child,t.child=null;i!==null;){if(e=i.alternate,e!==null&&vu(e)===null){t.child=i;break}e=i.sibling,i.sibling=n,n=i,i=e}Xo(t,!0,n,null,a,l);break;case"together":Xo(t,!1,null,null,void 0,l);break;default:t.memoizedState=null}return t.child}function un(e,t,n){if(e!==null&&(t.dependencies=e.dependencies),Gn|=t.lanes,(n&t.childLanes)===0)if(e!==null){if(oi(e,t,n,!1),(n&t.childLanes)===0)return null}else return null;if(e!==null&&t.child!==e.child)throw Error(C(153));if(t.child!==null){for(e=t.child,n=It(e,e.pendingProps),t.child=n,n.return=t;e.sibling!==null;)e=e.sibling,n=n.sibling=It(e,e.pendingProps),n.return=t;n.sibling=null}return t.child}function Hr(e,t){return(e.lanes&t)!==0?!0:(e=e.dependencies,!!(e!==null&&gu(e)))}function kh(e,t,n){switch(t.tag){case 3:ou(t,t.stateNode.containerInfo),Sn(t,Ce,e.memoizedState.cache),ul();break;case 27:case 5:cs(t);break;case 4:ou(t,t.stateNode.containerInfo);break;case 10:Sn(t,t.type,t.memoizedProps.value);break;case 31:if(t.memoizedState!==null)return t.flags|=128,Ds(t),null;break;case 13:var l=t.memoizedState;if(l!==null)return l.dehydrated!==null?(xn(t),t.flags|=128,null):(n&t.child.childLanes)!==0?Ip(e,t,n):(xn(t),e=un(e,t,n),e!==null?e.sibling:null);xn(t);break;case 19:var i=(e.flags&128)!==0;if(l=(n&t.childLanes)!==0,l||(oi(e,t,n,!1),l=(n&t.childLanes)!==0),i){if(l)return eg(e,t,n);t.flags|=128}if(i=t.memoizedState,i!==null&&(i.rendering=null,i.tail=null,i.lastEffect=null),te(he,he.current),l)break;return null;case 22:return t.lanes=0,Pp(e,t,n,t.pendingProps);case 24:Sn(t,Ce,e.memoizedState.cache)}return un(e,t,n)}function tg(e,t,n){if(e!==null)if(e.memoizedProps!==t.pendingProps)_e=!0;else{if(!Hr(e,n)&&(t.flags&128)===0)return _e=!1,kh(e,t,n);_e=(e.flags&131072)!==0}else _e=!1,j&&(t.flags&1048576)!==0&&ip(t,Xi,t.index);switch(t.lanes=0,t.tag){case 16:e:{var l=t.pendingProps;if(e=In(t.elementType),t.type=e,typeof e=="function")pr(e)?(l=cl(e,l),t.tag=1,t=Rf(null,t,e,l,n)):(t.tag=0,t=Hs(null,t,e,l,n));else{if(e!=null){var i=e.$$typeof;if(i===Is){t.tag=11,t=Ff(null,t,e,l,n);break e}else if(i===er){t.tag=14,t=Nf(null,t,e,l,n);break e}}throw t=ss(e)||e,Error(C(306,t,""))}}return t;case 0:return Hs(e,t,t.type,t.pendingProps,n);case 1:return l=t.type,i=cl(l,t.pendingProps),Rf(e,t,l,i,n);case 3:e:{if(ou(t,t.stateNode.containerInfo),e===null)throw Error(C(387));l=t.pendingProps;var a=t.memoizedState;i=a.element,Ms(e,t),Hi(t,l,null,n);var u=t.memoizedState;if(l=u.cache,Sn(t,Ce,l),l!==a.cache&&Es(t,[Ce],n,!0),Bi(),l=u.element,a.isDehydrated)if(a={element:l,isDehydrated:!1,cache:u.cache},t.updateQueue.baseState=a,t.memoizedState=a,t.flags&256){t=Uf(e,t,l,n);break e}else if(l!==i){i=xt(Error(C(424)),t),$i(i),t=Uf(e,t,l,n);break e}else{switch(e=t.stateNode.containerInfo,e.nodeType){case 9:e=e.body;break;default:e=e.nodeName==="HTML"?e.ownerDocument.body:e}for(ue=Et(e.firstChild),Be=t,j=!0,Tn=null,Ct=!0,n=cp(t,null,l,n),t.child=n;n;)n.flags=n.flags&-3|4096,n=n.sibling}else{if(ul(),l===i){t=un(e,t,n);break e}Ne(e,t,l,n)}t=t.child}return t;case 26:return eu(e,t),e===null?(n=ud(t.type,null,t.pendingProps,null))?t.memoizedState=n:j||(n=t.type,e=t.pendingProps,l=Du(Dn.current).createElement(n),l[Oe]=t,l[We]=e,Re(l,n,e),Ae(l),t.stateNode=l):t.memoizedState=ud(t.type,e.memoizedProps,t.pendingProps,e.memoizedState),null;case 27:return cs(t),e===null&&j&&(l=t.stateNode=Qg(t.type,t.pendingProps,Dn.current),Be=t,Ct=!0,i=ue,jn(t.type)?(Js=i,ue=Et(l.firstChild)):ue=i),Ne(e,t,t.pendingProps.children,n),eu(e,t),e===null&&(t.flags|=4194304),t.child;case 5:return e===null&&j&&((i=l=ue)&&(l=g1(l,t.type,t.pendingProps,Ct),l!==null?(t.stateNode=l,Be=t,ue=Et(l.firstChild),Ct=!1,i=!0):i=!1),i||Ln(t)),cs(t),i=t.type,a=t.pendingProps,u=e!==null?e.memoizedProps:null,l=a.children,Xs(i,a)?l=null:u!==null&&Xs(i,u)&&(t.flags|=32),t.memoizedState!==null&&(i=Cr(e,t,Fh,null,null,n),Ii._currentValue=i),eu(e,t),Ne(e,t,l,n),t.child;case 6:return e===null&&j&&((e=n=ue)&&(n=m1(n,t.pendingProps,Ct),n!==null?(t.stateNode=n,Be=t,ue=null,e=!0):e=!1),e||Ln(t)),null;case 13:return Ip(e,t,n);case 4:return ou(t,t.stateNode.containerInfo),l=t.pendingProps,e===null?t.child=sl(t,null,l,n):Ne(e,t,l,n),t.child;case 11:return Ff(e,t,t.type,t.pendingProps,n);case 7:return Ne(e,t,t.pendingProps,n),t.child;case 8:return Ne(e,t,t.pendingProps.children,n),t.child;case 12:return Ne(e,t,t.pendingProps.children,n),t.child;case 10:return l=t.pendingProps,Sn(t,t.type,l.value),Ne(e,t,l.children,n),t.child;case 9:return i=t.type._context,l=t.pendingProps.children,ol(t),i=He(i),l=l(i),t.flags|=1,Ne(e,t,l,n),t.child;case 14:return Nf(e,t,t.type,t.pendingProps,n);case 15:return Wp(e,t,t.type,t.pendingProps,n);case 19:return eg(e,t,n);case 31:return Lh(e,t,n);case 22:return Pp(e,t,n,t.pendingProps);case 24:return ol(t),l=He(Ce),e===null?(i=vr(),i===null&&(i=ee,a=hr(),i.pooledCache=a,a.refCount++,a!==null&&(i.pooledCacheLanes|=n),i=a),t.memoizedState={parent:l,cache:i},br(t),Sn(t,Ce,i)):((e.lanes&n)!==0&&(Ms(e,t),Hi(t,null,null,n),Bi()),i=e.memoizedState,a=t.memoizedState,i.parent!==l?(i={parent:l,cache:l},t.memoizedState=i,t.lanes===0&&(t.memoizedState=t.updateQueue.baseState=i),Sn(t,Ce,l)):(l=a.cache,Sn(t,Ce,l),l!==i.cache&&Es(t,[Ce],n,!0))),Ne(e,t,t.pendingProps.children,n),t.child;case 29:throw t.pendingProps}throw Error(C(156,t.tag))}function Yt(e){e.flags|=4}function $o(e,t,n,l,i){if((t=(e.mode&32)!==0)&&(t=!1),t){if(e.flags|=16777216,(i&335544128)===i)if(e.stateNode.complete)e.flags|=8192;else if(wg())e.flags|=8192;else throw il=mu,yr}else e.flags&=-16777217}function Lf(e,t){if(t.type!=="stylesheet"||(t.state.loading&4)!==0)e.flags&=-16777217;else if(e.flags|=16777216,!Zg(t))if(wg())e.flags|=8192;else throw il=mu,yr}function Va(e,t){t!==null&&(e.flags|=4),e.flags&16384&&(t=e.tag!==22?Md():536870912,e.lanes|=t,ei|=t)}function Si(e,t){if(!j)switch(e.tailMode){case"hidden":t=e.tail;for(var n=null;t!==null;)t.alternate!==null&&(n=t),t=t.sibling;n===null?e.tail=null:n.sibling=null;break;case"collapsed":n=e.tail;for(var l=null;n!==null;)n.alternate!==null&&(l=n),n=n.sibling;l===null?t||e.tail===null?e.tail=null:e.tail.sibling=null:l.sibling=null}}function ae(e){var t=e.alternate!==null&&e.alternate.child===e.child,n=0,l=0;if(t)for(var i=e.child;i!==null;)n|=i.lanes|i.childLanes,l|=i.subtreeFlags&65011712,l|=i.flags&65011712,i.return=e,i=i.sibling;else for(i=e.child;i!==null;)n|=i.lanes|i.childLanes,l|=i.subtreeFlags,l|=i.flags,i.return=e,i=i.sibling;return e.subtreeFlags|=l,e.childLanes=n,t}function Gh(e,t,n){var l=t.pendingProps;switch(mr(t),t.tag){case 16:case 15:case 0:case 11:case 7:case 8:case 12:case 9:case 14:return ae(t),null;case 1:return ae(t),null;case 3:return n=t.stateNode,l=null,e!==null&&(l=e.memoizedState.cache),t.memoizedState.cache!==l&&(t.flags|=2048),en(Ce),Zl(),n.pendingContext&&(n.context=n.pendingContext,n.pendingContext=null),(e===null||e.child===null)&&(wl(t)?Yt(t):e===null||e.memoizedState.isDehydrated&&(t.flags&256)===0||(t.flags|=1024,Vo())),ae(t),null;case 26:var i=t.type,a=t.memoizedState;return e===null?(Yt(t),a!==null?(ae(t),Lf(t,a)):(ae(t),$o(t,i,null,l,n))):a?a!==e.memoizedState?(Yt(t),ae(t),Lf(t,a)):(ae(t),t.flags&=-16777217):(e=e.memoizedProps,e!==l&&Yt(t),ae(t),$o(t,i,e,l,n)),null;case 27:if(su(t),n=Dn.current,i=t.type,e!==null&&t.stateNode!=null)e.memoizedProps!==l&&Yt(t);else{if(!l){if(t.stateNode===null)throw Error(C(166));return ae(t),null}e=Vt.current,wl(t)?gf(t,e):(e=Qg(i,l,n),t.stateNode=e,Yt(t))}return ae(t),null;case 5:if(su(t),i=t.type,e!==null&&t.stateNode!=null)e.memoizedProps!==l&&Yt(t);else{if(!l){if(t.stateNode===null)throw Error(C(166));return ae(t),null}if(a=Vt.current,wl(t))gf(t,a);else{var u=Du(Dn.current);switch(a){case 1:a=u.createElementNS("http://www.w3.org/2000/svg",i);break;case 2:a=u.createElementNS("http://www.w3.org/1998/Math/MathML",i);break;default:switch(i){case"svg":a=u.createElementNS("http://www.w3.org/2000/svg",i);break;case"math":a=u.createElementNS("http://www.w3.org/1998/Math/MathML",i);break;case"script":a=u.createElement("div"),a.innerHTML="<script><\/script>",a=a.removeChild(a.firstChild);break;case"select":a=typeof l.is=="string"?u.createElement("select",{is:l.is}):u.createElement("select"),l.multiple?a.multiple=!0:l.size&&(a.size=l.size);break;default:a=typeof l.is=="string"?u.createElement(i,{is:l.is}):u.createElement(i)}}a[Oe]=t,a[We]=l;e:for(u=t.child;u!==null;){if(u.tag===5||u.tag===6)a.appendChild(u.stateNode);else if(u.tag!==4&&u.tag!==27&&u.child!==null){u.child.return=u,u=u.child;continue}if(u===t)break e;for(;u.sibling===null;){if(u.return===null||u.return===t)break e;u=u.return}u.sibling.return=u.return,u=u.sibling}t.stateNode=a;e:switch(Re(a,i,l),i){case"button":case"input":case"select":case"textarea":l=!!l.autoFocus;break e;case"img":l=!0;break e;default:l=!1}l&&Yt(t)}}return ae(t),$o(t,t.type,e===null?null:e.memoizedProps,t.pendingProps,n),null;case 6:if(e&&t.stateNode!=null)e.memoizedProps!==l&&Yt(t);else{if(typeof l!="string"&&t.stateNode===null)throw Error(C(166));if(e=Dn.current,wl(t)){if(e=t.stateNode,n=t.memoizedProps,l=null,i=Be,i!==null)switch(i.tag){case 27:case 5:l=i.memoizedProps}e[Oe]=t,e=!!(e.nodeValue===n||l!==null&&l.suppressHydrationWarning===!0||Gg(e.nodeValue,n)),e||Ln(t,!0)}else e=Du(e).createTextNode(l),e[Oe]=t,t.stateNode=e}return ae(t),null;case 31:if(n=t.memoizedState,e===null||e.memoizedState!==null){if(l=wl(t),n!==null){if(e===null){if(!l)throw Error(C(318));if(e=t.memoizedState,e=e!==null?e.dehydrated:null,!e)throw Error(C(557));e[Oe]=t}else ul(),(t.flags&128)===0&&(t.memoizedState=null),t.flags|=4;ae(t),e=!1}else n=Vo(),e!==null&&e.memoizedState!==null&&(e.memoizedState.hydrationErrors=n),e=!0;if(!e)return t.flags&256?(it(t),t):(it(t),null);if((t.flags&128)!==0)throw Error(C(558))}return ae(t),null;case 13:if(l=t.memoizedState,e===null||e.memoizedState!==null&&e.memoizedState.dehydrated!==null){if(i=wl(t),l!==null&&l.dehydrated!==null){if(e===null){if(!i)throw Error(C(318));if(i=t.memoizedState,i=i!==null?i.dehydrated:null,!i)throw Error(C(317));i[Oe]=t}else ul(),(t.flags&128)===0&&(t.memoizedState=null),t.flags|=4;ae(t),i=!1}else i=Vo(),e!==null&&e.memoizedState!==null&&(e.memoizedState.hydrationErrors=i),i=!0;if(!i)return t.flags&256?(it(t),t):(it(t),null)}return it(t),(t.flags&128)!==0?(t.lanes=n,t):(n=l!==null,e=e!==null&&e.memoizedState!==null,n&&(l=t.child,i=null,l.alternate!==null&&l.alternate.memoizedState!==null&&l.alternate.memoizedState.cachePool!==null&&(i=l.alternate.memoizedState.cachePool.pool),a=null,l.memoizedState!==null&&l.memoizedState.cachePool!==null&&(a=l.memoizedState.cachePool.pool),a!==i&&(l.flags|=2048)),n!==e&&n&&(t.child.flags|=8192),Va(t,t.updateQueue),ae(t),null);case 4:return Zl(),e===null&&qr(t.stateNode.containerInfo),ae(t),null;case 10:return en(t.type),ae(t),null;case 19:if(De(he),l=t.memoizedState,l===null)return ae(t),null;if(i=(t.flags&128)!==0,a=l.rendering,a===null)if(i)Si(l,!1);else{if(pe!==0||e!==null&&(e.flags&128)!==0)for(e=t.child;e!==null;){if(a=vu(e),a!==null){for(t.flags|=128,Si(l,!1),e=a.updateQueue,t.updateQueue=e,Va(t,e),t.subtreeFlags=0,e=n,n=t.child;n!==null;)np(n,e),n=n.sibling;return te(he,he.current&1|2),j&&Zt(t,l.treeForkCount),t.child}e=e.sibling}l.tail!==null&&ot()>_u&&(t.flags|=128,i=!0,Si(l,!1),t.lanes=4194304)}else{if(!i)if(e=vu(a),e!==null){if(t.flags|=128,i=!0,e=e.updateQueue,t.updateQueue=e,Va(t,e),Si(l,!0),l.tail===null&&l.tailMode==="hidden"&&!a.alternate&&!j)return ae(t),null}else 2*ot()-l.renderingStartTime>_u&&n!==536870912&&(t.flags|=128,i=!0,Si(l,!1),t.lanes=4194304);l.isBackwards?(a.sibling=t.child,t.child=a):(e=l.last,e!==null?e.sibling=a:t.child=a,l.last=a)}return l.tail!==null?(e=l.tail,l.rendering=e,l.tail=e.sibling,l.renderingStartTime=ot(),e.sibling=null,n=he.current,te(he,i?n&1|2:n&1),j&&Zt(t,l.treeForkCount),e):(ae(t),null);case 22:case 23:return it(t),Sr(),l=t.memoizedState!==null,e!==null?e.memoizedState!==null!==l&&(t.flags|=8192):l&&(t.flags|=8192),l?(n&536870912)!==0&&(t.flags&128)===0&&(ae(t),t.subtreeFlags&6&&(t.flags|=8192)):ae(t),n=t.updateQueue,n!==null&&Va(t,n.retryQueue),n=null,e!==null&&e.memoizedState!==null&&e.memoizedState.cachePool!==null&&(n=e.memoizedState.cachePool.pool),l=null,t.memoizedState!==null&&t.memoizedState.cachePool!==null&&(l=t.memoizedState.cachePool.pool),l!==n&&(t.flags|=2048),e!==null&&De(ll),null;case 24:return n=null,e!==null&&(n=e.memoizedState.cache),t.memoizedState.cache!==n&&(t.flags|=2048),en(Ce),ae(t),null;case 25:return null;case 30:return null}throw Error(C(156,t.tag))}function qh(e,t){switch(mr(t),t.tag){case 1:return e=t.flags,e&65536?(t.flags=e&-65537|128,t):null;case 3:return en(Ce),Zl(),e=t.flags,(e&65536)!==0&&(e&128)===0?(t.flags=e&-65537|128,t):null;case 26:case 27:case 5:return su(t),null;case 31:if(t.memoizedState!==null){if(it(t),t.alternate===null)throw Error(C(340));ul()}return e=t.flags,e&65536?(t.flags=e&-65537|128,t):null;case 13:if(it(t),e=t.memoizedState,e!==null&&e.dehydrated!==null){if(t.alternate===null)throw Error(C(340));ul()}return e=t.flags,e&65536?(t.flags=e&-65537|128,t):null;case 19:return De(he),null;case 4:return Zl(),null;case 10:return en(t.type),null;case 22:case 23:return it(t),Sr(),e!==null&&De(ll),e=t.flags,e&65536?(t.flags=e&-65537|128,t):null;case 24:return en(Ce),null;case 25:return null;default:return null}}function ng(e,t){switch(mr(t),t.tag){case 3:en(Ce),Zl();break;case 26:case 27:case 5:su(t);break;case 4:Zl();break;case 31:t.memoizedState!==null&&it(t);break;case 13:it(t);break;case 19:De(he);break;case 10:en(t.type);break;case 22:case 23:it(t),Sr(),e!==null&&De(ll);break;case 24:en(Ce)}}function ca(e,t){try{var n=t.updateQueue,l=n!==null?n.lastEffect:null;if(l!==null){var i=l.next;n=i;do{if((n.tag&e)===e){l=void 0;var a=n.create,u=n.inst;l=a(),u.destroy=l}n=n.next}while(n!==i)}}catch(o){W(t,t.return,o)}}function kn(e,t,n){try{var l=t.updateQueue,i=l!==null?l.lastEffect:null;if(i!==null){var a=i.next;l=a;do{if((l.tag&e)===e){var u=l.inst,o=u.destroy;if(o!==void 0){u.destroy=void 0,i=t;var s=n,r=o;try{r()}catch(m){W(i,s,m)}}}l=l.next}while(l!==a)}}catch(m){W(t,t.return,m)}}function lg(e){var t=e.updateQueue;if(t!==null){var n=e.stateNode;try{dp(t,n)}catch(l){W(e,e.return,l)}}}function ig(e,t,n){n.props=cl(e.type,e.memoizedProps),n.state=e.memoizedState;try{n.componentWillUnmount()}catch(l){W(e,t,l)}}function Ui(e,t){try{var n=e.ref;if(n!==null){switch(e.tag){case 26:case 27:case 5:var l=e.stateNode;break;case 30:l=e.stateNode;break;default:l=e.stateNode}typeof n=="function"?e.refCleanup=n(l):n.current=l}}catch(i){W(e,t,i)}}function Ut(e,t){var n=e.ref,l=e.refCleanup;if(n!==null)if(typeof l=="function")try{l()}catch(i){W(e,t,i)}finally{e.refCleanup=null,e=e.alternate,e!=null&&(e.refCleanup=null)}else if(typeof n=="function")try{n(null)}catch(i){W(e,t,i)}else n.current=null}function ag(e){var t=e.type,n=e.memoizedProps,l=e.stateNode;try{e:switch(t){case"button":case"input":case"select":case"textarea":n.autoFocus&&l.focus();break e;case"img":n.src?l.src=n.src:n.srcSet&&(l.srcset=n.srcSet)}}catch(i){W(e,e.return,i)}}function Zo(e,t,n){try{var l=e.stateNode;s1(l,e.type,n,t),l[We]=t}catch(i){W(e,e.return,i)}}function ug(e){return e.tag===5||e.tag===3||e.tag===26||e.tag===27&&jn(e.type)||e.tag===4}function Ko(e){e:for(;;){for(;e.sibling===null;){if(e.return===null||ug(e.return))return null;e=e.return}for(e.sibling.return=e.return,e=e.sibling;e.tag!==5&&e.tag!==6&&e.tag!==18;){if(e.tag===27&&jn(e.type)||e.flags&2||e.child===null||e.tag===4)continue e;e.child.return=e,e=e.child}if(!(e.flags&2))return e.stateNode}}function Us(e,t,n){var l=e.tag;if(l===5||l===6)e=e.stateNode,t?(n.nodeType===9?n.body:n.nodeName==="HTML"?n.ownerDocument.body:n).insertBefore(e,t):(t=n.nodeType===9?n.body:n.nodeName==="HTML"?n.ownerDocument.body:n,t.appendChild(e),n=n._reactRootContainer,n!=null||t.onclick!==null||(t.onclick=Wt));else if(l!==4&&(l===27&&jn(e.type)&&(n=e.stateNode,t=null),e=e.child,e!==null))for(Us(e,t,n),e=e.sibling;e!==null;)Us(e,t,n),e=e.sibling}function Cu(e,t,n){var l=e.tag;if(l===5||l===6)e=e.stateNode,t?n.insertBefore(e,t):n.appendChild(e);else if(l!==4&&(l===27&&jn(e.type)&&(n=e.stateNode),e=e.child,e!==null))for(Cu(e,t,n),e=e.sibling;e!==null;)Cu(e,t,n),e=e.sibling}function og(e){var t=e.stateNode,n=e.memoizedProps;try{for(var l=e.type,i=t.attributes;i.length;)t.removeAttributeNode(i[0]);Re(t,l,n),t[Oe]=e,t[We]=n}catch(a){W(e,e.return,a)}}var Kt=!1,xe=!1,Jo=!1,kf=typeof WeakSet=="function"?WeakSet:Set,ze=null;function jh(e,t){if(e=e.containerInfo,Ys=Ou,e=Zd(e),cr(e)){if("selectionStart"in e)var n={start:e.selectionStart,end:e.selectionEnd};else e:{n=(n=e.ownerDocument)&&n.defaultView||window;var l=n.getSelection&&n.getSelection();if(l&&l.rangeCount!==0){n=l.anchorNode;var i=l.anchorOffset,a=l.focusNode;l=l.focusOffset;try{n.nodeType,a.nodeType}catch{n=null;break e}var u=0,o=-1,s=-1,r=0,m=0,v=e,d=null;t:for(;;){for(var c;v!==n||i!==0&&v.nodeType!==3||(o=u+i),v!==a||l!==0&&v.nodeType!==3||(s=u+l),v.nodeType===3&&(u+=v.nodeValue.length),(c=v.firstChild)!==null;)d=v,v=c;for(;;){if(v===e)break t;if(d===n&&++r===i&&(o=u),d===a&&++m===l&&(s=u),(c=v.nextSibling)!==null)break;v=d,d=v.parentNode}v=c}n=o===-1||s===-1?null:{start:o,end:s}}else n=null}n=n||{start:0,end:0}}else n=null;for(Qs={focusedElem:e,selectionRange:n},Ou=!1,ze=t;ze!==null;)if(t=ze,e=t.child,(t.subtreeFlags&1028)!==0&&e!==null)e.return=t,ze=e;else for(;ze!==null;){switch(t=ze,a=t.alternate,e=t.flags,t.tag){case 0:if((e&4)!==0&&(e=t.updateQueue,e=e!==null?e.events:null,e!==null))for(n=0;n<e.length;n++)i=e[n],i.ref.impl=i.nextImpl;break;case 11:case 15:break;case 1:if((e&1024)!==0&&a!==null){e=void 0,n=t,i=a.memoizedProps,a=a.memoizedState,l=n.stateNode;try{var S=cl(n.type,i);e=l.getSnapshotBeforeUpdate(S,a),l.__reactInternalSnapshotBeforeUpdate=e}catch(x){W(n,n.return,x)}}break;case 3:if((e&1024)!==0){if(e=t.stateNode.containerInfo,n=e.nodeType,n===9)$s(e);else if(n===1)switch(e.nodeName){case"HEAD":case"HTML":case"BODY":$s(e);break;default:e.textContent=""}}break;case 5:case 26:case 27:case 6:case 4:case 17:break;default:if((e&1024)!==0)throw Error(C(163))}if(e=t.sibling,e!==null){e.return=t.return,ze=e;break}ze=t.return}}function sg(e,t,n){var l=n.flags;switch(n.tag){case 0:case 11:case 15:Xt(e,n),l&4&&ca(5,n);break;case 1:if(Xt(e,n),l&4)if(e=n.stateNode,t===null)try{e.componentDidMount()}catch(u){W(n,n.return,u)}else{var i=cl(n.type,t.memoizedProps);t=t.memoizedState;try{e.componentDidUpdate(i,t,e.__reactInternalSnapshotBeforeUpdate)}catch(u){W(n,n.return,u)}}l&64&&lg(n),l&512&&Ui(n,n.return);break;case 3:if(Xt(e,n),l&64&&(e=n.updateQueue,e!==null)){if(t=null,n.child!==null)switch(n.child.tag){case 27:case 5:t=n.child.stateNode;break;case 1:t=n.child.stateNode}try{dp(e,t)}catch(u){W(n,n.return,u)}}break;case 27:t===null&&l&4&&og(n);case 26:case 5:Xt(e,n),t===null&&l&4&&ag(n),l&512&&Ui(n,n.return);break;case 12:Xt(e,n);break;case 31:Xt(e,n),l&4&&fg(e,n);break;case 13:Xt(e,n),l&4&&dg(e,n),l&64&&(e=n.memoizedState,e!==null&&(e=e.dehydrated,e!==null&&(n=Ph.bind(null,n),h1(e,n))));break;case 22:if(l=n.memoizedState!==null||Kt,!l){t=t!==null&&t.memoizedState!==null||xe,i=Kt;var a=xe;Kt=l,(xe=t)&&!a?$t(e,n,(n.subtreeFlags&8772)!==0):Xt(e,n),Kt=i,xe=a}break;case 30:break;default:Xt(e,n)}}function rg(e){var t=e.alternate;t!==null&&(e.alternate=null,rg(t)),e.child=null,e.deletions=null,e.sibling=null,e.tag===5&&(t=e.stateNode,t!==null&&ir(t)),e.stateNode=null,e.return=null,e.dependencies=null,e.memoizedProps=null,e.memoizedState=null,e.pendingProps=null,e.stateNode=null,e.updateQueue=null}var fe=null,Ze=!1;function Qt(e,t,n){for(n=n.child;n!==null;)cg(e,t,n),n=n.sibling}function cg(e,t,n){if(st&&typeof st.onCommitFiberUnmount=="function")try{st.onCommitFiberUnmount(la,n)}catch{}switch(n.tag){case 26:xe||Ut(n,t),Qt(e,t,n),n.memoizedState?n.memoizedState.count--:n.stateNode&&(n=n.stateNode,n.parentNode.removeChild(n));break;case 27:xe||Ut(n,t);var l=fe,i=Ze;jn(n.type)&&(fe=n.stateNode,Ze=!1),Qt(e,t,n),Gi(n.stateNode),fe=l,Ze=i;break;case 5:xe||Ut(n,t);case 6:if(l=fe,i=Ze,fe=null,Qt(e,t,n),fe=l,Ze=i,fe!==null)if(Ze)try{(fe.nodeType===9?fe.body:fe.nodeName==="HTML"?fe.ownerDocument.body:fe).removeChild(n.stateNode)}catch(a){W(n,t,a)}else try{fe.removeChild(n.stateNode)}catch(a){W(n,t,a)}break;case 18:fe!==null&&(Ze?(e=fe,td(e.nodeType===9?e.body:e.nodeName==="HTML"?e.ownerDocument.body:e,n.stateNode),ii(e)):td(fe,n.stateNode));break;case 4:l=fe,i=Ze,fe=n.stateNode.containerInfo,Ze=!0,Qt(e,t,n),fe=l,Ze=i;break;case 0:case 11:case 14:case 15:kn(2,n,t),xe||kn(4,n,t),Qt(e,t,n);break;case 1:xe||(Ut(n,t),l=n.stateNode,typeof l.componentWillUnmount=="function"&&ig(n,t,l)),Qt(e,t,n);break;case 21:Qt(e,t,n);break;case 22:xe=(l=xe)||n.memoizedState!==null,Qt(e,t,n),xe=l;break;default:Qt(e,t,n)}}function fg(e,t){if(t.memoizedState===null&&(e=t.alternate,e!==null&&(e=e.memoizedState,e!==null))){e=e.dehydrated;try{ii(e)}catch(n){W(t,t.return,n)}}}function dg(e,t){if(t.memoizedState===null&&(e=t.alternate,e!==null&&(e=e.memoizedState,e!==null&&(e=e.dehydrated,e!==null))))try{ii(e)}catch(n){W(t,t.return,n)}}function Yh(e){switch(e.tag){case 31:case 13:case 19:var t=e.stateNode;return t===null&&(t=e.stateNode=new kf),t;case 22:return e=e.stateNode,t=e._retryCache,t===null&&(t=e._retryCache=new kf),t;default:throw Error(C(435,e.tag))}}function La(e,t){var n=Yh(e);t.forEach(function(l){if(!n.has(l)){n.add(l);var i=Ih.bind(null,e,l);l.then(i,i)}})}function Xe(e,t){var n=t.deletions;if(n!==null)for(var l=0;l<n.length;l++){var i=n[l],a=e,u=t,o=u;e:for(;o!==null;){switch(o.tag){case 27:if(jn(o.type)){fe=o.stateNode,Ze=!1;break e}break;case 5:fe=o.stateNode,Ze=!1;break e;case 3:case 4:fe=o.stateNode.containerInfo,Ze=!0;break e}o=o.return}if(fe===null)throw Error(C(160));cg(a,u,i),fe=null,Ze=!1,a=i.alternate,a!==null&&(a.return=null),i.return=null}if(t.subtreeFlags&13886)for(t=t.child;t!==null;)pg(t,e),t=t.sibling}var Tt=null;function pg(e,t){var n=e.alternate,l=e.flags;switch(e.tag){case 0:case 11:case 14:case 15:Xe(t,e),$e(e),l&4&&(kn(3,e,e.return),ca(3,e),kn(5,e,e.return));break;case 1:Xe(t,e),$e(e),l&512&&(xe||n===null||Ut(n,n.return)),l&64&&Kt&&(e=e.updateQueue,e!==null&&(l=e.callbacks,l!==null&&(n=e.shared.hiddenCallbacks,e.shared.hiddenCallbacks=n===null?l:n.concat(l))));break;case 26:var i=Tt;if(Xe(t,e),$e(e),l&512&&(xe||n===null||Ut(n,n.return)),l&4){var a=n!==null?n.memoizedState:null;if(l=e.memoizedState,n===null)if(l===null)if(e.stateNode===null){e:{l=e.type,n=e.memoizedProps,i=i.ownerDocument||i;t:switch(l){case"title":a=i.getElementsByTagName("title")[0],(!a||a[ua]||a[Oe]||a.namespaceURI==="http://www.w3.org/2000/svg"||a.hasAttribute("itemprop"))&&(a=i.createElement(l),i.head.insertBefore(a,i.querySelector("head > title"))),Re(a,l,n),a[Oe]=e,Ae(a),l=a;break e;case"link":var u=sd("link","href",i).get(l+(n.href||""));if(u){for(var o=0;o<u.length;o++)if(a=u[o],a.getAttribute("href")===(n.href==null||n.href===""?null:n.href)&&a.getAttribute("rel")===(n.rel==null?null:n.rel)&&a.getAttribute("title")===(n.title==null?null:n.title)&&a.getAttribute("crossorigin")===(n.crossOrigin==null?null:n.crossOrigin)){u.splice(o,1);break t}}a=i.createElement(l),Re(a,l,n),i.head.appendChild(a);break;case"meta":if(u=sd("meta","content",i).get(l+(n.content||""))){for(o=0;o<u.length;o++)if(a=u[o],a.getAttribute("content")===(n.content==null?null:""+n.content)&&a.getAttribute("name")===(n.name==null?null:n.name)&&a.getAttribute("property")===(n.property==null?null:n.property)&&a.getAttribute("http-equiv")===(n.httpEquiv==null?null:n.httpEquiv)&&a.getAttribute("charset")===(n.charSet==null?null:n.charSet)){u.splice(o,1);break t}}a=i.createElement(l),Re(a,l,n),i.head.appendChild(a);break;default:throw Error(C(468,l))}a[Oe]=e,Ae(a),l=a}e.stateNode=l}else rd(i,e.type,e.stateNode);else e.stateNode=od(i,l,e.memoizedProps);else a!==l?(a===null?n.stateNode!==null&&(n=n.stateNode,n.parentNode.removeChild(n)):a.count--,l===null?rd(i,e.type,e.stateNode):od(i,l,e.memoizedProps)):l===null&&e.stateNode!==null&&Zo(e,e.memoizedProps,n.memoizedProps)}break;case 27:Xe(t,e),$e(e),l&512&&(xe||n===null||Ut(n,n.return)),n!==null&&l&4&&Zo(e,e.memoizedProps,n.memoizedProps);break;case 5:if(Xe(t,e),$e(e),l&512&&(xe||n===null||Ut(n,n.return)),e.flags&32){i=e.stateNode;try{Jl(i,"")}catch(S){W(e,e.return,S)}}l&4&&e.stateNode!=null&&(i=e.memoizedProps,Zo(e,i,n!==null?n.memoizedProps:i)),l&1024&&(Jo=!0);break;case 6:if(Xe(t,e),$e(e),l&4){if(e.stateNode===null)throw Error(C(162));l=e.memoizedProps,n=e.stateNode;try{n.nodeValue=l}catch(S){W(e,e.return,S)}}break;case 3:if(lu=null,i=Tt,Tt=Tu(t.containerInfo),Xe(t,e),Tt=i,$e(e),l&4&&n!==null&&n.memoizedState.isDehydrated)try{ii(t.containerInfo)}catch(S){W(e,e.return,S)}Jo&&(Jo=!1,gg(e));break;case 4:l=Tt,Tt=Tu(e.stateNode.containerInfo),Xe(t,e),$e(e),Tt=l;break;case 12:Xe(t,e),$e(e);break;case 31:Xe(t,e),$e(e),l&4&&(l=e.updateQueue,l!==null&&(e.updateQueue=null,La(e,l)));break;case 13:Xe(t,e),$e(e),e.child.flags&8192&&e.memoizedState!==null!=(n!==null&&n.memoizedState!==null)&&(Xu=ot()),l&4&&(l=e.updateQueue,l!==null&&(e.updateQueue=null,La(e,l)));break;case 22:i=e.memoizedState!==null;var s=n!==null&&n.memoizedState!==null,r=Kt,m=xe;if(Kt=r||i,xe=m||s,Xe(t,e),xe=m,Kt=r,$e(e),l&8192)e:for(t=e.stateNode,t._visibility=i?t._visibility&-2:t._visibility|1,i&&(n===null||s||Kt||xe||el(e)),n=null,t=e;;){if(t.tag===5||t.tag===26){if(n===null){s=n=t;try{if(a=s.stateNode,i)u=a.style,typeof u.setProperty=="function"?u.setProperty("display","none","important"):u.display="none";else{o=s.stateNode;var v=s.memoizedProps.style,d=v!=null&&v.hasOwnProperty("display")?v.display:null;o.style.display=d==null||typeof d=="boolean"?"":(""+d).trim()}}catch(S){W(s,s.return,S)}}}else if(t.tag===6){if(n===null){s=t;try{s.stateNode.nodeValue=i?"":s.memoizedProps}catch(S){W(s,s.return,S)}}}else if(t.tag===18){if(n===null){s=t;try{var c=s.stateNode;i?nd(c,!0):nd(s.stateNode,!1)}catch(S){W(s,s.return,S)}}}else if((t.tag!==22&&t.tag!==23||t.memoizedState===null||t===e)&&t.child!==null){t.child.return=t,t=t.child;continue}if(t===e)break e;for(;t.sibling===null;){if(t.return===null||t.return===e)break e;n===t&&(n=null),t=t.return}n===t&&(n=null),t.sibling.return=t.return,t=t.sibling}l&4&&(l=e.updateQueue,l!==null&&(n=l.retryQueue,n!==null&&(l.retryQueue=null,La(e,n))));break;case 19:Xe(t,e),$e(e),l&4&&(l=e.updateQueue,l!==null&&(e.updateQueue=null,La(e,l)));break;case 30:break;case 21:break;default:Xe(t,e),$e(e)}}function $e(e){var t=e.flags;if(t&2){try{for(var n,l=e.return;l!==null;){if(ug(l)){n=l;break}l=l.return}if(n==null)throw Error(C(160));switch(n.tag){case 27:var i=n.stateNode,a=Ko(e);Cu(e,a,i);break;case 5:var u=n.stateNode;n.flags&32&&(Jl(u,""),n.flags&=-33);var o=Ko(e);Cu(e,o,u);break;case 3:case 4:var s=n.stateNode.containerInfo,r=Ko(e);Us(e,r,s);break;default:throw Error(C(161))}}catch(m){W(e,e.return,m)}e.flags&=-3}t&4096&&(e.flags&=-4097)}function gg(e){if(e.subtreeFlags&1024)for(e=e.child;e!==null;){var t=e;gg(t),t.tag===5&&t.flags&1024&&t.stateNode.reset(),e=e.sibling}}function Xt(e,t){if(t.subtreeFlags&8772)for(t=t.child;t!==null;)sg(e,t.alternate,t),t=t.sibling}function el(e){for(e=e.child;e!==null;){var t=e;switch(t.tag){case 0:case 11:case 14:case 15:kn(4,t,t.return),el(t);break;case 1:Ut(t,t.return);var n=t.stateNode;typeof n.componentWillUnmount=="function"&&ig(t,t.return,n),el(t);break;case 27:Gi(t.stateNode);case 26:case 5:Ut(t,t.return),el(t);break;case 22:t.memoizedState===null&&el(t);break;case 30:el(t);break;default:el(t)}e=e.sibling}}function $t(e,t,n){for(n=n&&(t.subtreeFlags&8772)!==0,t=t.child;t!==null;){var l=t.alternate,i=e,a=t,u=a.flags;switch(a.tag){case 0:case 11:case 15:$t(i,a,n),ca(4,a);break;case 1:if($t(i,a,n),l=a,i=l.stateNode,typeof i.componentDidMount=="function")try{i.componentDidMount()}catch(r){W(l,l.return,r)}if(l=a,i=l.updateQueue,i!==null){var o=l.stateNode;try{var s=i.shared.hiddenCallbacks;if(s!==null)for(i.shared.hiddenCallbacks=null,i=0;i<s.length;i++)fp(s[i],o)}catch(r){W(l,l.return,r)}}n&&u&64&&lg(a),Ui(a,a.return);break;case 27:og(a);case 26:case 5:$t(i,a,n),n&&l===null&&u&4&&ag(a),Ui(a,a.return);break;case 12:$t(i,a,n);break;case 31:$t(i,a,n),n&&u&4&&fg(i,a);break;case 13:$t(i,a,n),n&&u&4&&dg(i,a);break;case 22:a.memoizedState===null&&$t(i,a,n),Ui(a,a.return);break;case 30:break;default:$t(i,a,n)}t=t.sibling}}function Rr(e,t){var n=null;e!==null&&e.memoizedState!==null&&e.memoizedState.cachePool!==null&&(n=e.memoizedState.cachePool.pool),e=null,t.memoizedState!==null&&t.memoizedState.cachePool!==null&&(e=t.memoizedState.cachePool.pool),e!==n&&(e!=null&&e.refCount++,n!=null&&sa(n))}function Ur(e,t){e=null,t.alternate!==null&&(e=t.alternate.memoizedState.cache),t=t.memoizedState.cache,t!==e&&(t.refCount++,e!=null&&sa(e))}function Dt(e,t,n,l){if(t.subtreeFlags&10256)for(t=t.child;t!==null;)mg(e,t,n,l),t=t.sibling}function mg(e,t,n,l){var i=t.flags;switch(t.tag){case 0:case 11:case 15:Dt(e,t,n,l),i&2048&&ca(9,t);break;case 1:Dt(e,t,n,l);break;case 3:Dt(e,t,n,l),i&2048&&(e=null,t.alternate!==null&&(e=t.alternate.memoizedState.cache),t=t.memoizedState.cache,t!==e&&(t.refCount++,e!=null&&sa(e)));break;case 12:if(i&2048){Dt(e,t,n,l),e=t.stateNode;try{var a=t.memoizedProps,u=a.id,o=a.onPostCommit;typeof o=="function"&&o(u,t.alternate===null?"mount":"update",e.passiveEffectDuration,-0)}catch(s){W(t,t.return,s)}}else Dt(e,t,n,l);break;case 31:Dt(e,t,n,l);break;case 13:Dt(e,t,n,l);break;case 23:break;case 22:a=t.stateNode,u=t.alternate,t.memoizedState!==null?a._visibility&2?Dt(e,t,n,l):Vi(e,t):a._visibility&2?Dt(e,t,n,l):(a._visibility|=2,zl(e,t,n,l,(t.subtreeFlags&10256)!==0||!1)),i&2048&&Rr(u,t);break;case 24:Dt(e,t,n,l),i&2048&&Ur(t.alternate,t);break;default:Dt(e,t,n,l)}}function zl(e,t,n,l,i){for(i=i&&((t.subtreeFlags&10256)!==0||!1),t=t.child;t!==null;){var a=e,u=t,o=n,s=l,r=u.flags;switch(u.tag){case 0:case 11:case 15:zl(a,u,o,s,i),ca(8,u);break;case 23:break;case 22:var m=u.stateNode;u.memoizedState!==null?m._visibility&2?zl(a,u,o,s,i):Vi(a,u):(m._visibility|=2,zl(a,u,o,s,i)),i&&r&2048&&Rr(u.alternate,u);break;case 24:zl(a,u,o,s,i),i&&r&2048&&Ur(u.alternate,u);break;default:zl(a,u,o,s,i)}t=t.sibling}}function Vi(e,t){if(t.subtreeFlags&10256)for(t=t.child;t!==null;){var n=e,l=t,i=l.flags;switch(l.tag){case 22:Vi(n,l),i&2048&&Rr(l.alternate,l);break;case 24:Vi(n,l),i&2048&&Ur(l.alternate,l);break;default:Vi(n,l)}t=t.sibling}}var Ai=8192;function Ml(e,t,n){if(e.subtreeFlags&Ai)for(e=e.child;e!==null;)hg(e,t,n),e=e.sibling}function hg(e,t,n){switch(e.tag){case 26:Ml(e,t,n),e.flags&Ai&&e.memoizedState!==null&&A1(n,Tt,e.memoizedState,e.memoizedProps);break;case 5:Ml(e,t,n);break;case 3:case 4:var l=Tt;Tt=Tu(e.stateNode.containerInfo),Ml(e,t,n),Tt=l;break;case 22:e.memoizedState===null&&(l=e.alternate,l!==null&&l.memoizedState!==null?(l=Ai,Ai=16777216,Ml(e,t,n),Ai=l):Ml(e,t,n));break;default:Ml(e,t,n)}}function vg(e){var t=e.alternate;if(t!==null&&(e=t.child,e!==null)){t.child=null;do t=e.sibling,e.sibling=null,e=t;while(e!==null)}}function xi(e){var t=e.deletions;if((e.flags&16)!==0){if(t!==null)for(var n=0;n<t.length;n++){var l=t[n];ze=l,bg(l,e)}vg(e)}if(e.subtreeFlags&10256)for(e=e.child;e!==null;)yg(e),e=e.sibling}function yg(e){switch(e.tag){case 0:case 11:case 15:xi(e),e.flags&2048&&kn(9,e,e.return);break;case 3:xi(e);break;case 12:xi(e);break;case 22:var t=e.stateNode;e.memoizedState!==null&&t._visibility&2&&(e.return===null||e.return.tag!==13)?(t._visibility&=-3,tu(e)):xi(e);break;default:xi(e)}}function tu(e){var t=e.deletions;if((e.flags&16)!==0){if(t!==null)for(var n=0;n<t.length;n++){var l=t[n];ze=l,bg(l,e)}vg(e)}for(e=e.child;e!==null;){switch(t=e,t.tag){case 0:case 11:case 15:kn(8,t,t.return),tu(t);break;case 22:n=t.stateNode,n._visibility&2&&(n._visibility&=-3,tu(t));break;default:tu(t)}e=e.sibling}}function bg(e,t){for(;ze!==null;){var n=ze;switch(n.tag){case 0:case 11:case 15:kn(8,n,t);break;case 23:case 22:if(n.memoizedState!==null&&n.memoizedState.cachePool!==null){var l=n.memoizedState.cachePool.pool;l!=null&&l.refCount++}break;case 24:sa(n.memoizedState.cache)}if(l=n.child,l!==null)l.return=n,ze=l;else e:for(n=e;ze!==null;){l=ze;var i=l.sibling,a=l.return;if(rg(l),l===n){ze=null;break e}if(i!==null){i.return=a,ze=i;break e}ze=a}}}var Qh={getCacheForType:function(e){var t=He(Ce),n=t.data.get(e);return n===void 0&&(n=e(),t.data.set(e,n)),n},cacheSignal:function(){return He(Ce).controller.signal}},Xh=typeof WeakMap=="function"?WeakMap:Map,$=0,ee=null,G=null,q=0,J=0,lt=null,Mn=!1,ri=!1,Vr=!1,on=0,pe=0,Gn=0,al=0,Lr=0,ut=0,ei=0,Li=null,Ke=null,Vs=!1,Xu=0,Sg=0,_u=1/0,Eu=null,On=null,Ee=0,Bn=null,ti=null,tn=0,Ls=0,ks=null,xg=null,ki=0,Gs=null;function ct(){return($&2)!==0&&q!==0?q&-q:B.T!==null?Gr():Td()}function Cg(){if(ut===0)if((q&536870912)===0||j){var e=Da;Da<<=1,(Da&3932160)===0&&(Da=262144),ut=e}else ut=536870912;return e=dt.current,e!==null&&(e.flags|=32),ut}function Je(e,t,n){(e===ee&&(J===2||J===9)||e.cancelPendingCommit!==null)&&(ni(e,0),zn(e,q,ut,!1)),aa(e,n),(($&2)===0||e!==ee)&&(e===ee&&(($&2)===0&&(al|=n),pe===4&&zn(e,q,ut,!1)),kt(e))}function _g(e,t,n){if(($&6)!==0)throw Error(C(327));var l=!n&&(t&127)===0&&(t&e.expiredLanes)===0||ia(e,t),i=l?Kh(e,t):Wo(e,t,!0),a=l;do{if(i===0){ri&&!l&&zn(e,t,0,!1);break}else{if(n=e.current.alternate,a&&!$h(n)){i=Wo(e,t,!1),a=!1;continue}if(i===2){if(a=t,e.errorRecoveryDisabledLanes&a)var u=0;else u=e.pendingLanes&-536870913,u=u!==0?u:u&536870912?536870912:0;if(u!==0){t=u;e:{var o=e;i=Li;var s=o.current.memoizedState.isDehydrated;if(s&&(ni(o,u).flags|=256),u=Wo(o,u,!1),u!==2){if(Vr&&!s){o.errorRecoveryDisabledLanes|=a,al|=a,i=4;break e}a=Ke,Ke=i,a!==null&&(Ke===null?Ke=a:Ke.push.apply(Ke,a))}i=u}if(a=!1,i!==2)continue}}if(i===1){ni(e,0),zn(e,t,0,!0);break}e:{switch(l=e,a=i,a){case 0:case 1:throw Error(C(345));case 4:if((t&4194048)!==t)break;case 6:zn(l,t,ut,!Mn);break e;case 2:Ke=null;break;case 3:case 5:break;default:throw Error(C(329))}if((t&62914560)===t&&(i=Xu+300-ot(),10<i)){if(zn(l,t,ut,!Mn),Hu(l,0,!0)!==0)break e;tn=t,l.timeoutHandle=jg(Gf.bind(null,l,n,Ke,Eu,Vs,t,ut,al,ei,Mn,a,"Throttled",-0,0),i);break e}Gf(l,n,Ke,Eu,Vs,t,ut,al,ei,Mn,a,null,-0,0)}}break}while(!0);kt(e)}function Gf(e,t,n,l,i,a,u,o,s,r,m,v,d,c){if(e.timeoutHandle=-1,v=t.subtreeFlags,v&8192||(v&16785408)===16785408){v={stylesheets:null,count:0,imgCount:0,imgBytes:0,suspenseyImages:[],waitingForImages:!0,waitingForViewTransition:!1,unsuspend:Wt},hg(t,a,v);var S=(a&62914560)===a?Xu-ot():(a&4194048)===a?Sg-ot():0;if(S=D1(v,S),S!==null){tn=a,e.cancelPendingCommit=S(jf.bind(null,e,t,a,n,l,i,u,o,s,m,v,null,d,c)),zn(e,a,u,!r);return}}jf(e,t,a,n,l,i,u,o,s)}function $h(e){for(var t=e;;){var n=t.tag;if((n===0||n===11||n===15)&&t.flags&16384&&(n=t.updateQueue,n!==null&&(n=n.stores,n!==null)))for(var l=0;l<n.length;l++){var i=n[l],a=i.getSnapshot;i=i.value;try{if(!ft(a(),i))return!1}catch{return!1}}if(n=t.child,t.subtreeFlags&16384&&n!==null)n.return=t,t=n;else{if(t===e)break;for(;t.sibling===null;){if(t.return===null||t.return===e)return!0;t=t.return}t.sibling.return=t.return,t=t.sibling}}return!0}function zn(e,t,n,l){t&=~Lr,t&=~al,e.suspendedLanes|=t,e.pingedLanes&=~t,l&&(e.warmLanes|=t),l=e.expirationTimes;for(var i=t;0<i;){var a=31-rt(i),u=1<<a;l[a]=-1,i&=~u}n!==0&&zd(e,n,t)}function $u(){return($&6)===0?(fa(0,!1),!1):!0}function kr(){if(G!==null){if(J===0)var e=G.return;else e=G,Pt=ml=null,wr(e),Ql=null,Zi=0,e=G;for(;e!==null;)ng(e.alternate,e),e=e.return;G=null}}function ni(e,t){var n=e.timeoutHandle;n!==-1&&(e.timeoutHandle=-1,f1(n)),n=e.cancelPendingCommit,n!==null&&(e.cancelPendingCommit=null,n()),tn=0,kr(),ee=e,G=n=It(e.current,null),q=t,J=0,lt=null,Mn=!1,ri=ia(e,t),Vr=!1,ei=ut=Lr=al=Gn=pe=0,Ke=Li=null,Vs=!1,(t&8)!==0&&(t|=t&32);var l=e.entangledLanes;if(l!==0)for(e=e.entanglements,l&=t;0<l;){var i=31-rt(l),a=1<<i;t|=e[i],l&=~a}return on=t,Lu(),n}function Eg(e,t){L=null,B.H=Ji,t===si||t===Gu?(t=bf(),J=3):t===yr?(t=bf(),J=4):J=t===Br?8:t!==null&&typeof t=="object"&&typeof t.then=="function"?6:1,lt=t,G===null&&(pe=1,Su(e,xt(t,e.current)))}function wg(){var e=dt.current;return e===null?!0:(q&4194048)===q?_t===null:(q&62914560)===q||(q&536870912)!==0?e===_t:!1}function Mg(){var e=B.H;return B.H=Ji,e===null?Ji:e}function zg(){var e=B.A;return B.A=Qh,e}function wu(){pe=4,Mn||(q&4194048)!==q&&dt.current!==null||(ri=!0),(Gn&134217727)===0&&(al&134217727)===0||ee===null||zn(ee,q,ut,!1)}function Wo(e,t,n){var l=$;$|=2;var i=Mg(),a=zg();(ee!==e||q!==t)&&(Eu=null,ni(e,t)),t=!1;var u=pe;e:do try{if(J!==0&&G!==null){var o=G,s=lt;switch(J){case 8:kr(),u=6;break e;case 3:case 2:case 9:case 6:dt.current===null&&(t=!0);var r=J;if(J=0,lt=null,kl(e,o,s,r),n&&ri){u=0;break e}break;default:r=J,J=0,lt=null,kl(e,o,s,r)}}Zh(),u=pe;break}catch(m){Eg(e,m)}while(!0);return t&&e.shellSuspendCounter++,Pt=ml=null,$=l,B.H=i,B.A=a,G===null&&(ee=null,q=0,Lu()),u}function Zh(){for(;G!==null;)Ag(G)}function Kh(e,t){var n=$;$|=2;var l=Mg(),i=zg();ee!==e||q!==t?(Eu=null,_u=ot()+500,ni(e,t)):ri=ia(e,t);e:do try{if(J!==0&&G!==null){t=G;var a=lt;t:switch(J){case 1:J=0,lt=null,kl(e,t,a,1);break;case 2:case 9:if(yf(a)){J=0,lt=null,qf(t);break}t=function(){J!==2&&J!==9||ee!==e||(J=7),kt(e)},a.then(t,t);break e;case 3:J=7;break e;case 4:J=5;break e;case 7:yf(a)?(J=0,lt=null,qf(t)):(J=0,lt=null,kl(e,t,a,7));break;case 5:var u=null;switch(G.tag){case 26:u=G.memoizedState;case 5:case 27:var o=G;if(u?Zg(u):o.stateNode.complete){J=0,lt=null;var s=o.sibling;if(s!==null)G=s;else{var r=o.return;r!==null?(G=r,Zu(r)):G=null}break t}}J=0,lt=null,kl(e,t,a,5);break;case 6:J=0,lt=null,kl(e,t,a,6);break;case 8:kr(),pe=6;break e;default:throw Error(C(462))}}Jh();break}catch(m){Eg(e,m)}while(!0);return Pt=ml=null,B.H=l,B.A=i,$=n,G!==null?0:(ee=null,q=0,Lu(),pe)}function Jh(){for(;G!==null&&!b0();)Ag(G)}function Ag(e){var t=tg(e.alternate,e,on);e.memoizedProps=e.pendingProps,t===null?Zu(e):G=t}function qf(e){var t=e,n=t.alternate;switch(t.tag){case 15:case 0:t=Hf(n,t,t.pendingProps,t.type,void 0,q);break;case 11:t=Hf(n,t,t.pendingProps,t.type.render,t.ref,q);break;case 5:wr(t);default:ng(n,t),t=G=np(t,on),t=tg(n,t,on)}e.memoizedProps=e.pendingProps,t===null?Zu(e):G=t}function kl(e,t,n,l){Pt=ml=null,wr(t),Ql=null,Zi=0;var i=t.return;try{if(Vh(e,i,t,n,q)){pe=1,Su(e,xt(n,e.current)),G=null;return}}catch(a){if(i!==null)throw G=i,a;pe=1,Su(e,xt(n,e.current)),G=null;return}t.flags&32768?(j||l===1?e=!0:ri||(q&536870912)!==0?e=!1:(Mn=e=!0,(l===2||l===9||l===3||l===6)&&(l=dt.current,l!==null&&l.tag===13&&(l.flags|=16384))),Dg(t,e)):Zu(t)}function Zu(e){var t=e;do{if((t.flags&32768)!==0){Dg(t,Mn);return}e=t.return;var n=Gh(t.alternate,t,on);if(n!==null){G=n;return}if(t=t.sibling,t!==null){G=t;return}G=t=e}while(t!==null);pe===0&&(pe=5)}function Dg(e,t){do{var n=qh(e.alternate,e);if(n!==null){n.flags&=32767,G=n;return}if(n=e.return,n!==null&&(n.flags|=32768,n.subtreeFlags=0,n.deletions=null),!t&&(e=e.sibling,e!==null)){G=e;return}G=e=n}while(e!==null);pe=6,G=null}function jf(e,t,n,l,i,a,u,o,s){e.cancelPendingCommit=null;do Ku();while(Ee!==0);if(($&6)!==0)throw Error(C(327));if(t!==null){if(t===e.current)throw Error(C(177));if(a=t.lanes|t.childLanes,a|=fr,D0(e,n,a,u,o,s),e===ee&&(G=ee=null,q=0),ti=t,Bn=e,tn=n,Ls=a,ks=i,xg=l,(t.subtreeFlags&10256)!==0||(t.flags&10256)!==0?(e.callbackNode=null,e.callbackPriority=0,e1(ru,function(){return Bg(),null})):(e.callbackNode=null,e.callbackPriority=0),l=(t.flags&13878)!==0,(t.subtreeFlags&13878)!==0||l){l=B.T,B.T=null,i=Z.p,Z.p=2,u=$,$|=4;try{jh(e,t,n)}finally{$=u,Z.p=i,B.T=l}}Ee=1,Tg(),Fg(),Ng()}}function Tg(){if(Ee===1){Ee=0;var e=Bn,t=ti,n=(t.flags&13878)!==0;if((t.subtreeFlags&13878)!==0||n){n=B.T,B.T=null;var l=Z.p;Z.p=2;var i=$;$|=4;try{pg(t,e);var a=Qs,u=Zd(e.containerInfo),o=a.focusedElem,s=a.selectionRange;if(u!==o&&o&&o.ownerDocument&&$d(o.ownerDocument.documentElement,o)){if(s!==null&&cr(o)){var r=s.start,m=s.end;if(m===void 0&&(m=r),"selectionStart"in o)o.selectionStart=r,o.selectionEnd=Math.min(m,o.value.length);else{var v=o.ownerDocument||document,d=v&&v.defaultView||window;if(d.getSelection){var c=d.getSelection(),S=o.textContent.length,x=Math.min(s.start,S),w=s.end===void 0?x:Math.min(s.end,S);!c.extend&&x>w&&(u=w,w=x,x=u);var p=ff(o,x),f=ff(o,w);if(p&&f&&(c.rangeCount!==1||c.anchorNode!==p.node||c.anchorOffset!==p.offset||c.focusNode!==f.node||c.focusOffset!==f.offset)){var h=v.createRange();h.setStart(p.node,p.offset),c.removeAllRanges(),x>w?(c.addRange(h),c.extend(f.node,f.offset)):(h.setEnd(f.node,f.offset),c.addRange(h))}}}}for(v=[],c=o;c=c.parentNode;)c.nodeType===1&&v.push({element:c,left:c.scrollLeft,top:c.scrollTop});for(typeof o.focus=="function"&&o.focus(),o=0;o<v.length;o++){var b=v[o];b.element.scrollLeft=b.left,b.element.scrollTop=b.top}}Ou=!!Ys,Qs=Ys=null}finally{$=i,Z.p=l,B.T=n}}e.current=t,Ee=2}}function Fg(){if(Ee===2){Ee=0;var e=Bn,t=ti,n=(t.flags&8772)!==0;if((t.subtreeFlags&8772)!==0||n){n=B.T,B.T=null;var l=Z.p;Z.p=2;var i=$;$|=4;try{sg(e,t.alternate,t)}finally{$=i,Z.p=l,B.T=n}}Ee=3}}function Ng(){if(Ee===4||Ee===3){Ee=0,S0();var e=Bn,t=ti,n=tn,l=xg;(t.subtreeFlags&10256)!==0||(t.flags&10256)!==0?Ee=5:(Ee=0,ti=Bn=null,Og(e,e.pendingLanes));var i=e.pendingLanes;if(i===0&&(On=null),lr(n),t=t.stateNode,st&&typeof st.onCommitFiberRoot=="function")try{st.onCommitFiberRoot(la,t,void 0,(t.current.flags&128)===128)}catch{}if(l!==null){t=B.T,i=Z.p,Z.p=2,B.T=null;try{for(var a=e.onRecoverableError,u=0;u<l.length;u++){var o=l[u];a(o.value,{componentStack:o.stack})}}finally{B.T=t,Z.p=i}}(tn&3)!==0&&Ku(),kt(e),i=e.pendingLanes,(n&261930)!==0&&(i&42)!==0?e===Gs?ki++:(ki=0,Gs=e):ki=0,fa(0,!1)}}function Og(e,t){(e.pooledCacheLanes&=t)===0&&(t=e.pooledCache,t!=null&&(e.pooledCache=null,sa(t)))}function Ku(){return Tg(),Fg(),Ng(),Bg()}function Bg(){if(Ee!==5)return!1;var e=Bn,t=Ls;Ls=0;var n=lr(tn),l=B.T,i=Z.p;try{Z.p=32>n?32:n,B.T=null,n=ks,ks=null;var a=Bn,u=tn;if(Ee=0,ti=Bn=null,tn=0,($&6)!==0)throw Error(C(331));var o=$;if($|=4,yg(a.current),mg(a,a.current,u,n),$=o,fa(0,!1),st&&typeof st.onPostCommitFiberRoot=="function")try{st.onPostCommitFiberRoot(la,a)}catch{}return!0}finally{Z.p=i,B.T=l,Og(e,t)}}function Yf(e,t,n){t=xt(n,t),t=Bs(e.stateNode,t,2),e=Nn(e,t,2),e!==null&&(aa(e,2),kt(e))}function W(e,t,n){if(e.tag===3)Yf(e,e,n);else for(;t!==null;){if(t.tag===3){Yf(t,e,n);break}else if(t.tag===1){var l=t.stateNode;if(typeof t.type.getDerivedStateFromError=="function"||typeof l.componentDidCatch=="function"&&(On===null||!On.has(l))){e=xt(n,e),n=Kp(2),l=Nn(t,n,2),l!==null&&(Jp(n,l,t,e),aa(l,2),kt(l));break}}t=t.return}}function Po(e,t,n){var l=e.pingCache;if(l===null){l=e.pingCache=new Xh;var i=new Set;l.set(t,i)}else i=l.get(t),i===void 0&&(i=new Set,l.set(t,i));i.has(n)||(Vr=!0,i.add(n),e=Wh.bind(null,e,t,n),t.then(e,e))}function Wh(e,t,n){var l=e.pingCache;l!==null&&l.delete(t),e.pingedLanes|=e.suspendedLanes&n,e.warmLanes&=~n,ee===e&&(q&n)===n&&(pe===4||pe===3&&(q&62914560)===q&&300>ot()-Xu?($&2)===0&&ni(e,0):Lr|=n,ei===q&&(ei=0)),kt(e)}function Hg(e,t){t===0&&(t=Md()),e=gl(e,t),e!==null&&(aa(e,t),kt(e))}function Ph(e){var t=e.memoizedState,n=0;t!==null&&(n=t.retryLane),Hg(e,n)}function Ih(e,t){var n=0;switch(e.tag){case 31:case 13:var l=e.stateNode,i=e.memoizedState;i!==null&&(n=i.retryLane);break;case 19:l=e.stateNode;break;case 22:l=e.stateNode._retryCache;break;default:throw Error(C(314))}l!==null&&l.delete(t),Hg(e,n)}function e1(e,t){return tr(e,t)}var Mu=null,Al=null,qs=!1,zu=!1,Io=!1,An=0;function kt(e){e!==Al&&e.next===null&&(Al===null?Mu=Al=e:Al=Al.next=e),zu=!0,qs||(qs=!0,n1())}function fa(e,t){if(!Io&&zu){Io=!0;do for(var n=!1,l=Mu;l!==null;){if(!t)if(e!==0){var i=l.pendingLanes;if(i===0)var a=0;else{var u=l.suspendedLanes,o=l.pingedLanes;a=(1<<31-rt(42|e)+1)-1,a&=i&~(u&~o),a=a&201326741?a&201326741|1:a?a|2:0}a!==0&&(n=!0,Qf(l,a))}else a=q,a=Hu(l,l===ee?a:0,l.cancelPendingCommit!==null||l.timeoutHandle!==-1),(a&3)===0||ia(l,a)||(n=!0,Qf(l,a));l=l.next}while(n);Io=!1}}function t1(){Rg()}function Rg(){zu=qs=!1;var e=0;An!==0&&c1()&&(e=An);for(var t=ot(),n=null,l=Mu;l!==null;){var i=l.next,a=Ug(l,t);a===0?(l.next=null,n===null?Mu=i:n.next=i,i===null&&(Al=n)):(n=l,(e!==0||(a&3)!==0)&&(zu=!0)),l=i}Ee!==0&&Ee!==5||fa(e,!1),An!==0&&(An=0)}function Ug(e,t){for(var n=e.suspendedLanes,l=e.pingedLanes,i=e.expirationTimes,a=e.pendingLanes&-62914561;0<a;){var u=31-rt(a),o=1<<u,s=i[u];s===-1?((o&n)===0||(o&l)!==0)&&(i[u]=A0(o,t)):s<=t&&(e.expiredLanes|=o),a&=~o}if(t=ee,n=q,n=Hu(e,e===t?n:0,e.cancelPendingCommit!==null||e.timeoutHandle!==-1),l=e.callbackNode,n===0||e===t&&(J===2||J===9)||e.cancelPendingCommit!==null)return l!==null&&l!==null&&Ao(l),e.callbackNode=null,e.callbackPriority=0;if((n&3)===0||ia(e,n)){if(t=n&-n,t===e.callbackPriority)return t;switch(l!==null&&Ao(l),lr(n)){case 2:case 8:n=Ed;break;case 32:n=ru;break;case 268435456:n=wd;break;default:n=ru}return l=Vg.bind(null,e),n=tr(n,l),e.callbackPriority=t,e.callbackNode=n,t}return l!==null&&l!==null&&Ao(l),e.callbackPriority=2,e.callbackNode=null,2}function Vg(e,t){if(Ee!==0&&Ee!==5)return e.callbackNode=null,e.callbackPriority=0,null;var n=e.callbackNode;if(Ku()&&e.callbackNode!==n)return null;var l=q;return l=Hu(e,e===ee?l:0,e.cancelPendingCommit!==null||e.timeoutHandle!==-1),l===0?null:(_g(e,l,t),Ug(e,ot()),e.callbackNode!=null&&e.callbackNode===n?Vg.bind(null,e):null)}function Qf(e,t){if(Ku())return null;_g(e,t,!0)}function n1(){d1(function(){($&6)!==0?tr(_d,t1):Rg()})}function Gr(){if(An===0){var e=Wl;e===0&&(e=Aa,Aa<<=1,(Aa&261888)===0&&(Aa=256)),An=e}return An}function Xf(e){return e==null||typeof e=="symbol"||typeof e=="boolean"?null:typeof e=="function"?e:Xa(""+e)}function $f(e,t){var n=t.ownerDocument.createElement("input");return n.name=t.name,n.value=t.value,e.id&&n.setAttribute("form",e.id),t.parentNode.insertBefore(n,t),e=new FormData(e),n.parentNode.removeChild(n),e}function l1(e,t,n,l,i){if(t==="submit"&&n&&n.stateNode===i){var a=Xf((i[We]||null).action),u=l.submitter;u&&(t=(t=u[We]||null)?Xf(t.formAction):u.getAttribute("formAction"),t!==null&&(a=t,u=null));var o=new Ru("action","action",null,l,i);e.push({event:o,listeners:[{instance:null,listener:function(){if(l.defaultPrevented){if(An!==0){var s=u?$f(i,u):new FormData(i);Ns(n,{pending:!0,data:s,method:i.method,action:a},null,s)}}else typeof a=="function"&&(o.preventDefault(),s=u?$f(i,u):new FormData(i),Ns(n,{pending:!0,data:s,method:i.method,action:a},a,s))},currentTarget:i}]})}}for(ka=0;ka<Ss.length;ka++)Ga=Ss[ka],Zf=Ga.toLowerCase(),Kf=Ga[0].toUpperCase()+Ga.slice(1),Ft(Zf,"on"+Kf);var Ga,Zf,Kf,ka;Ft(Jd,"onAnimationEnd");Ft(Wd,"onAnimationIteration");Ft(Pd,"onAnimationStart");Ft("dblclick","onDoubleClick");Ft("focusin","onFocus");Ft("focusout","onBlur");Ft(xh,"onTransitionRun");Ft(Ch,"onTransitionStart");Ft(_h,"onTransitionCancel");Ft(Id,"onTransitionEnd");Kl("onMouseEnter",["mouseout","mouseover"]);Kl("onMouseLeave",["mouseout","mouseover"]);Kl("onPointerEnter",["pointerout","pointerover"]);Kl("onPointerLeave",["pointerout","pointerover"]);fl("onChange","change click focusin focusout input keydown keyup selectionchange".split(" "));fl("onSelect","focusout contextmenu dragend focusin keydown keyup mousedown mouseup selectionchange".split(" "));fl("onBeforeInput",["compositionend","keypress","textInput","paste"]);fl("onCompositionEnd","compositionend focusout keydown keypress keyup mousedown".split(" "));fl("onCompositionStart","compositionstart focusout keydown keypress keyup mousedown".split(" "));fl("onCompositionUpdate","compositionupdate focusout keydown keypress keyup mousedown".split(" "));var Wi="abort canplay canplaythrough durationchange emptied encrypted ended error loadeddata loadedmetadata loadstart pause play playing progress ratechange resize seeked seeking stalled suspend timeupdate volumechange waiting".split(" "),i1=new Set("beforetoggle cancel close invalid load scroll scrollend toggle".split(" ").concat(Wi));function Lg(e,t){t=(t&4)!==0;for(var n=0;n<e.length;n++){var l=e[n],i=l.event;l=l.listeners;e:{var a=void 0;if(t)for(var u=l.length-1;0<=u;u--){var o=l[u],s=o.instance,r=o.currentTarget;if(o=o.listener,s!==a&&i.isPropagationStopped())break e;a=o,i.currentTarget=r;try{a(i)}catch(m){fu(m)}i.currentTarget=null,a=s}else for(u=0;u<l.length;u++){if(o=l[u],s=o.instance,r=o.currentTarget,o=o.listener,s!==a&&i.isPropagationStopped())break e;a=o,i.currentTarget=r;try{a(i)}catch(m){fu(m)}i.currentTarget=null,a=s}}}}function k(e,t){var n=t[ds];n===void 0&&(n=t[ds]=new Set);var l=e+"__bubble";n.has(l)||(kg(t,e,2,!1),n.add(l))}function es(e,t,n){var l=0;t&&(l|=4),kg(n,e,l,t)}var qa="_reactListening"+Math.random().toString(36).slice(2);function qr(e){if(!e[qa]){e[qa]=!0,Fd.forEach(function(n){n!=="selectionchange"&&(i1.has(n)||es(n,!1,e),es(n,!0,e))});var t=e.nodeType===9?e:e.ownerDocument;t===null||t[qa]||(t[qa]=!0,es("selectionchange",!1,t))}}function kg(e,t,n,l){switch(Ig(t)){case 2:var i=N1;break;case 8:i=O1;break;default:i=Xr}n=i.bind(null,t,n,e),i=void 0,!vs||t!=="touchstart"&&t!=="touchmove"&&t!=="wheel"||(i=!0),l?i!==void 0?e.addEventListener(t,n,{capture:!0,passive:i}):e.addEventListener(t,n,!0):i!==void 0?e.addEventListener(t,n,{passive:i}):e.addEventListener(t,n,!1)}function ts(e,t,n,l,i){var a=l;if((t&1)===0&&(t&2)===0&&l!==null)e:for(;;){if(l===null)return;var u=l.tag;if(u===3||u===4){var o=l.stateNode.containerInfo;if(o===i)break;if(u===4)for(u=l.return;u!==null;){var s=u.tag;if((s===3||s===4)&&u.stateNode.containerInfo===i)return;u=u.return}for(;o!==null;){if(u=Fl(o),u===null)return;if(s=u.tag,s===5||s===6||s===26||s===27){l=a=u;continue e}o=o.parentNode}}l=l.return}Ld(function(){var r=a,m=ur(n),v=[];e:{var d=ep.get(e);if(d!==void 0){var c=Ru,S=e;switch(e){case"keypress":if(Za(n)===0)break e;case"keydown":case"keyup":c=I0;break;case"focusin":S="focus",c=Oo;break;case"focusout":S="blur",c=Oo;break;case"beforeblur":case"afterblur":c=Oo;break;case"click":if(n.button===2)break e;case"auxclick":case"dblclick":case"mousedown":case"mousemove":case"mouseup":case"mouseout":case"mouseover":case"contextmenu":c=tf;break;case"drag":case"dragend":case"dragenter":case"dragexit":case"dragleave":case"dragover":case"dragstart":case"drop":c=G0;break;case"touchcancel":case"touchend":case"touchmove":case"touchstart":c=nh;break;case Jd:case Wd:case Pd:c=Y0;break;case Id:c=ih;break;case"scroll":case"scrollend":c=L0;break;case"wheel":c=uh;break;case"copy":case"cut":case"paste":c=X0;break;case"gotpointercapture":case"lostpointercapture":case"pointercancel":case"pointerdown":case"pointermove":case"pointerout":case"pointerover":case"pointerup":c=lf;break;case"toggle":case"beforetoggle":c=sh}var x=(t&4)!==0,w=!x&&(e==="scroll"||e==="scrollend"),p=x?d!==null?d+"Capture":null:d;x=[];for(var f=r,h;f!==null;){var b=f;if(h=b.stateNode,b=b.tag,b!==5&&b!==26&&b!==27||h===null||p===null||(b=ji(f,p),b!=null&&x.push(Pi(f,b,h))),w)break;f=f.return}0<x.length&&(d=new c(d,S,null,n,m),v.push({event:d,listeners:x}))}}if((t&7)===0){e:{if(d=e==="mouseover"||e==="pointerover",c=e==="mouseout"||e==="pointerout",d&&n!==hs&&(S=n.relatedTarget||n.fromElement)&&(Fl(S)||S[ai]))break e;if((c||d)&&(d=m.window===m?m:(d=m.ownerDocument)?d.defaultView||d.parentWindow:window,c?(S=n.relatedTarget||n.toElement,c=r,S=S?Fl(S):null,S!==null&&(w=na(S),x=S.tag,S!==w||x!==5&&x!==27&&x!==6)&&(S=null)):(c=null,S=r),c!==S)){if(x=tf,b="onMouseLeave",p="onMouseEnter",f="mouse",(e==="pointerout"||e==="pointerover")&&(x=lf,b="onPointerLeave",p="onPointerEnter",f="pointer"),w=c==null?d:Mi(c),h=S==null?d:Mi(S),d=new x(b,f+"leave",c,n,m),d.target=w,d.relatedTarget=h,b=null,Fl(m)===r&&(x=new x(p,f+"enter",S,n,m),x.target=h,x.relatedTarget=w,b=x),w=b,c&&S)t:{for(x=a1,p=c,f=S,h=0,b=p;b;b=x(b))h++;b=0;for(var z=f;z;z=x(z))b++;for(;0<h-b;)p=x(p),h--;for(;0<b-h;)f=x(f),b--;for(;h--;){if(p===f||f!==null&&p===f.alternate){x=p;break t}p=x(p),f=x(f)}x=null}else x=null;c!==null&&Jf(v,d,c,x,!1),S!==null&&w!==null&&Jf(v,w,S,x,!0)}}e:{if(d=r?Mi(r):window,c=d.nodeName&&d.nodeName.toLowerCase(),c==="select"||c==="input"&&d.type==="file")var _=sf;else if(of(d))if(Qd)_=yh;else{_=hh;var E=mh}else c=d.nodeName,!c||c.toLowerCase()!=="input"||d.type!=="checkbox"&&d.type!=="radio"?r&&ar(r.elementType)&&(_=sf):_=vh;if(_&&(_=_(e,r))){Yd(v,_,n,m);break e}E&&E(e,d,r),e==="focusout"&&r&&d.type==="number"&&r.memoizedProps.value!=null&&ms(d,"number",d.value)}switch(E=r?Mi(r):window,e){case"focusin":(of(E)||E.contentEditable==="true")&&(Bl=E,ys=r,Fi=null);break;case"focusout":Fi=ys=Bl=null;break;case"mousedown":bs=!0;break;case"contextmenu":case"mouseup":case"dragend":bs=!1,df(v,n,m);break;case"selectionchange":if(Sh)break;case"keydown":case"keyup":df(v,n,m)}var A;if(rr)e:{switch(e){case"compositionstart":var F="onCompositionStart";break e;case"compositionend":F="onCompositionEnd";break e;case"compositionupdate":F="onCompositionUpdate";break e}F=void 0}else Ol?qd(e,n)&&(F="onCompositionEnd"):e==="keydown"&&n.keyCode===229&&(F="onCompositionStart");F&&(Gd&&n.locale!=="ko"&&(Ol||F!=="onCompositionStart"?F==="onCompositionEnd"&&Ol&&(A=kd()):(wn=m,or="value"in wn?wn.value:wn.textContent,Ol=!0)),E=Au(r,F),0<E.length&&(F=new nf(F,e,null,n,m),v.push({event:F,listeners:E}),A?F.data=A:(A=jd(n),A!==null&&(F.data=A)))),(A=ch?fh(e,n):dh(e,n))&&(F=Au(r,"onBeforeInput"),0<F.length&&(E=new nf("onBeforeInput","beforeinput",null,n,m),v.push({event:E,listeners:F}),E.data=A)),l1(v,e,r,n,m)}Lg(v,t)})}function Pi(e,t,n){return{instance:e,listener:t,currentTarget:n}}function Au(e,t){for(var n=t+"Capture",l=[];e!==null;){var i=e,a=i.stateNode;if(i=i.tag,i!==5&&i!==26&&i!==27||a===null||(i=ji(e,n),i!=null&&l.unshift(Pi(e,i,a)),i=ji(e,t),i!=null&&l.push(Pi(e,i,a))),e.tag===3)return l;e=e.return}return[]}function a1(e){if(e===null)return null;do e=e.return;while(e&&e.tag!==5&&e.tag!==27);return e||null}function Jf(e,t,n,l,i){for(var a=t._reactName,u=[];n!==null&&n!==l;){var o=n,s=o.alternate,r=o.stateNode;if(o=o.tag,s!==null&&s===l)break;o!==5&&o!==26&&o!==27||r===null||(s=r,i?(r=ji(n,a),r!=null&&u.unshift(Pi(n,r,s))):i||(r=ji(n,a),r!=null&&u.push(Pi(n,r,s)))),n=n.return}u.length!==0&&e.push({event:t,listeners:u})}var u1=/\r\n?/g,o1=/\u0000|\uFFFD/g;function Wf(e){return(typeof e=="string"?e:""+e).replace(u1,`
`).replace(o1,"")}function Gg(e,t){return t=Wf(t),Wf(e)===t}function P(e,t,n,l,i,a){switch(n){case"children":typeof l=="string"?t==="body"||t==="textarea"&&l===""||Jl(e,l):(typeof l=="number"||typeof l=="bigint")&&t!=="body"&&Jl(e,""+l);break;case"className":Fa(e,"class",l);break;case"tabIndex":Fa(e,"tabindex",l);break;case"dir":case"role":case"viewBox":case"width":case"height":Fa(e,n,l);break;case"style":Vd(e,l,a);break;case"data":if(t!=="object"){Fa(e,"data",l);break}case"src":case"href":if(l===""&&(t!=="a"||n!=="href")){e.removeAttribute(n);break}if(l==null||typeof l=="function"||typeof l=="symbol"||typeof l=="boolean"){e.removeAttribute(n);break}l=Xa(""+l),e.setAttribute(n,l);break;case"action":case"formAction":if(typeof l=="function"){e.setAttribute(n,"javascript:throw new Error('A React form was unexpectedly submitted. If you called form.submit() manually, consider using form.requestSubmit() instead. If you\\'re trying to use event.stopPropagation() in a submit event handler, consider also calling event.preventDefault().')");break}else typeof a=="function"&&(n==="formAction"?(t!=="input"&&P(e,t,"name",i.name,i,null),P(e,t,"formEncType",i.formEncType,i,null),P(e,t,"formMethod",i.formMethod,i,null),P(e,t,"formTarget",i.formTarget,i,null)):(P(e,t,"encType",i.encType,i,null),P(e,t,"method",i.method,i,null),P(e,t,"target",i.target,i,null)));if(l==null||typeof l=="symbol"||typeof l=="boolean"){e.removeAttribute(n);break}l=Xa(""+l),e.setAttribute(n,l);break;case"onClick":l!=null&&(e.onclick=Wt);break;case"onScroll":l!=null&&k("scroll",e);break;case"onScrollEnd":l!=null&&k("scrollend",e);break;case"dangerouslySetInnerHTML":if(l!=null){if(typeof l!="object"||!("__html"in l))throw Error(C(61));if(n=l.__html,n!=null){if(i.children!=null)throw Error(C(60));e.innerHTML=n}}break;case"multiple":e.multiple=l&&typeof l!="function"&&typeof l!="symbol";break;case"muted":e.muted=l&&typeof l!="function"&&typeof l!="symbol";break;case"suppressContentEditableWarning":case"suppressHydrationWarning":case"defaultValue":case"defaultChecked":case"innerHTML":case"ref":break;case"autoFocus":break;case"xlinkHref":if(l==null||typeof l=="function"||typeof l=="boolean"||typeof l=="symbol"){e.removeAttribute("xlink:href");break}n=Xa(""+l),e.setAttributeNS("http://www.w3.org/1999/xlink","xlink:href",n);break;case"contentEditable":case"spellCheck":case"draggable":case"value":case"autoReverse":case"externalResourcesRequired":case"focusable":case"preserveAlpha":l!=null&&typeof l!="function"&&typeof l!="symbol"?e.setAttribute(n,""+l):e.removeAttribute(n);break;case"inert":case"allowFullScreen":case"async":case"autoPlay":case"controls":case"default":case"defer":case"disabled":case"disablePictureInPicture":case"disableRemotePlayback":case"formNoValidate":case"hidden":case"loop":case"noModule":case"noValidate":case"open":case"playsInline":case"readOnly":case"required":case"reversed":case"scoped":case"seamless":case"itemScope":l&&typeof l!="function"&&typeof l!="symbol"?e.setAttribute(n,""):e.removeAttribute(n);break;case"capture":case"download":l===!0?e.setAttribute(n,""):l!==!1&&l!=null&&typeof l!="function"&&typeof l!="symbol"?e.setAttribute(n,l):e.removeAttribute(n);break;case"cols":case"rows":case"size":case"span":l!=null&&typeof l!="function"&&typeof l!="symbol"&&!isNaN(l)&&1<=l?e.setAttribute(n,l):e.removeAttribute(n);break;case"rowSpan":case"start":l==null||typeof l=="function"||typeof l=="symbol"||isNaN(l)?e.removeAttribute(n):e.setAttribute(n,l);break;case"popover":k("beforetoggle",e),k("toggle",e),Qa(e,"popover",l);break;case"xlinkActuate":jt(e,"http://www.w3.org/1999/xlink","xlink:actuate",l);break;case"xlinkArcrole":jt(e,"http://www.w3.org/1999/xlink","xlink:arcrole",l);break;case"xlinkRole":jt(e,"http://www.w3.org/1999/xlink","xlink:role",l);break;case"xlinkShow":jt(e,"http://www.w3.org/1999/xlink","xlink:show",l);break;case"xlinkTitle":jt(e,"http://www.w3.org/1999/xlink","xlink:title",l);break;case"xlinkType":jt(e,"http://www.w3.org/1999/xlink","xlink:type",l);break;case"xmlBase":jt(e,"http://www.w3.org/XML/1998/namespace","xml:base",l);break;case"xmlLang":jt(e,"http://www.w3.org/XML/1998/namespace","xml:lang",l);break;case"xmlSpace":jt(e,"http://www.w3.org/XML/1998/namespace","xml:space",l);break;case"is":Qa(e,"is",l);break;case"innerText":case"textContent":break;default:(!(2<n.length)||n[0]!=="o"&&n[0]!=="O"||n[1]!=="n"&&n[1]!=="N")&&(n=U0.get(n)||n,Qa(e,n,l))}}function js(e,t,n,l,i,a){switch(n){case"style":Vd(e,l,a);break;case"dangerouslySetInnerHTML":if(l!=null){if(typeof l!="object"||!("__html"in l))throw Error(C(61));if(n=l.__html,n!=null){if(i.children!=null)throw Error(C(60));e.innerHTML=n}}break;case"children":typeof l=="string"?Jl(e,l):(typeof l=="number"||typeof l=="bigint")&&Jl(e,""+l);break;case"onScroll":l!=null&&k("scroll",e);break;case"onScrollEnd":l!=null&&k("scrollend",e);break;case"onClick":l!=null&&(e.onclick=Wt);break;case"suppressContentEditableWarning":case"suppressHydrationWarning":case"innerHTML":case"ref":break;case"innerText":case"textContent":break;default:if(!Nd.hasOwnProperty(n))e:{if(n[0]==="o"&&n[1]==="n"&&(i=n.endsWith("Capture"),t=n.slice(2,i?n.length-7:void 0),a=e[We]||null,a=a!=null?a[n]:null,typeof a=="function"&&e.removeEventListener(t,a,i),typeof l=="function")){typeof a!="function"&&a!==null&&(n in e?e[n]=null:e.hasAttribute(n)&&e.removeAttribute(n)),e.addEventListener(t,l,i);break e}n in e?e[n]=l:l===!0?e.setAttribute(n,""):Qa(e,n,l)}}}function Re(e,t,n){switch(t){case"div":case"span":case"svg":case"path":case"a":case"g":case"p":case"li":break;case"img":k("error",e),k("load",e);var l=!1,i=!1,a;for(a in n)if(n.hasOwnProperty(a)){var u=n[a];if(u!=null)switch(a){case"src":l=!0;break;case"srcSet":i=!0;break;case"children":case"dangerouslySetInnerHTML":throw Error(C(137,t));default:P(e,t,a,u,n,null)}}i&&P(e,t,"srcSet",n.srcSet,n,null),l&&P(e,t,"src",n.src,n,null);return;case"input":k("invalid",e);var o=a=u=i=null,s=null,r=null;for(l in n)if(n.hasOwnProperty(l)){var m=n[l];if(m!=null)switch(l){case"name":i=m;break;case"type":u=m;break;case"checked":s=m;break;case"defaultChecked":r=m;break;case"value":a=m;break;case"defaultValue":o=m;break;case"children":case"dangerouslySetInnerHTML":if(m!=null)throw Error(C(137,t));break;default:P(e,t,l,m,n,null)}}Hd(e,a,o,s,r,u,i,!1);return;case"select":k("invalid",e),l=u=a=null;for(i in n)if(n.hasOwnProperty(i)&&(o=n[i],o!=null))switch(i){case"value":a=o;break;case"defaultValue":u=o;break;case"multiple":l=o;default:P(e,t,i,o,n,null)}t=a,n=u,e.multiple=!!l,t!=null?ql(e,!!l,t,!1):n!=null&&ql(e,!!l,n,!0);return;case"textarea":k("invalid",e),a=i=l=null;for(u in n)if(n.hasOwnProperty(u)&&(o=n[u],o!=null))switch(u){case"value":l=o;break;case"defaultValue":i=o;break;case"children":a=o;break;case"dangerouslySetInnerHTML":if(o!=null)throw Error(C(91));break;default:P(e,t,u,o,n,null)}Ud(e,l,i,a);return;case"option":for(s in n)if(n.hasOwnProperty(s)&&(l=n[s],l!=null))switch(s){case"selected":e.selected=l&&typeof l!="function"&&typeof l!="symbol";break;default:P(e,t,s,l,n,null)}return;case"dialog":k("beforetoggle",e),k("toggle",e),k("cancel",e),k("close",e);break;case"iframe":case"object":k("load",e);break;case"video":case"audio":for(l=0;l<Wi.length;l++)k(Wi[l],e);break;case"image":k("error",e),k("load",e);break;case"details":k("toggle",e);break;case"embed":case"source":case"link":k("error",e),k("load",e);case"area":case"base":case"br":case"col":case"hr":case"keygen":case"meta":case"param":case"track":case"wbr":case"menuitem":for(r in n)if(n.hasOwnProperty(r)&&(l=n[r],l!=null))switch(r){case"children":case"dangerouslySetInnerHTML":throw Error(C(137,t));default:P(e,t,r,l,n,null)}return;default:if(ar(t)){for(m in n)n.hasOwnProperty(m)&&(l=n[m],l!==void 0&&js(e,t,m,l,n,void 0));return}}for(o in n)n.hasOwnProperty(o)&&(l=n[o],l!=null&&P(e,t,o,l,n,null))}function s1(e,t,n,l){switch(t){case"div":case"span":case"svg":case"path":case"a":case"g":case"p":case"li":break;case"input":var i=null,a=null,u=null,o=null,s=null,r=null,m=null;for(c in n){var v=n[c];if(n.hasOwnProperty(c)&&v!=null)switch(c){case"checked":break;case"value":break;case"defaultValue":s=v;default:l.hasOwnProperty(c)||P(e,t,c,null,l,v)}}for(var d in l){var c=l[d];if(v=n[d],l.hasOwnProperty(d)&&(c!=null||v!=null))switch(d){case"type":a=c;break;case"name":i=c;break;case"checked":r=c;break;case"defaultChecked":m=c;break;case"value":u=c;break;case"defaultValue":o=c;break;case"children":case"dangerouslySetInnerHTML":if(c!=null)throw Error(C(137,t));break;default:c!==v&&P(e,t,d,c,l,v)}}gs(e,u,o,s,r,m,a,i);return;case"select":c=u=o=d=null;for(a in n)if(s=n[a],n.hasOwnProperty(a)&&s!=null)switch(a){case"value":break;case"multiple":c=s;default:l.hasOwnProperty(a)||P(e,t,a,null,l,s)}for(i in l)if(a=l[i],s=n[i],l.hasOwnProperty(i)&&(a!=null||s!=null))switch(i){case"value":d=a;break;case"defaultValue":o=a;break;case"multiple":u=a;default:a!==s&&P(e,t,i,a,l,s)}t=o,n=u,l=c,d!=null?ql(e,!!n,d,!1):!!l!=!!n&&(t!=null?ql(e,!!n,t,!0):ql(e,!!n,n?[]:"",!1));return;case"textarea":c=d=null;for(o in n)if(i=n[o],n.hasOwnProperty(o)&&i!=null&&!l.hasOwnProperty(o))switch(o){case"value":break;case"children":break;default:P(e,t,o,null,l,i)}for(u in l)if(i=l[u],a=n[u],l.hasOwnProperty(u)&&(i!=null||a!=null))switch(u){case"value":d=i;break;case"defaultValue":c=i;break;case"children":break;case"dangerouslySetInnerHTML":if(i!=null)throw Error(C(91));break;default:i!==a&&P(e,t,u,i,l,a)}Rd(e,d,c);return;case"option":for(var S in n)if(d=n[S],n.hasOwnProperty(S)&&d!=null&&!l.hasOwnProperty(S))switch(S){case"selected":e.selected=!1;break;default:P(e,t,S,null,l,d)}for(s in l)if(d=l[s],c=n[s],l.hasOwnProperty(s)&&d!==c&&(d!=null||c!=null))switch(s){case"selected":e.selected=d&&typeof d!="function"&&typeof d!="symbol";break;default:P(e,t,s,d,l,c)}return;case"img":case"link":case"area":case"base":case"br":case"col":case"embed":case"hr":case"keygen":case"meta":case"param":case"source":case"track":case"wbr":case"menuitem":for(var x in n)d=n[x],n.hasOwnProperty(x)&&d!=null&&!l.hasOwnProperty(x)&&P(e,t,x,null,l,d);for(r in l)if(d=l[r],c=n[r],l.hasOwnProperty(r)&&d!==c&&(d!=null||c!=null))switch(r){case"children":case"dangerouslySetInnerHTML":if(d!=null)throw Error(C(137,t));break;default:P(e,t,r,d,l,c)}return;default:if(ar(t)){for(var w in n)d=n[w],n.hasOwnProperty(w)&&d!==void 0&&!l.hasOwnProperty(w)&&js(e,t,w,void 0,l,d);for(m in l)d=l[m],c=n[m],!l.hasOwnProperty(m)||d===c||d===void 0&&c===void 0||js(e,t,m,d,l,c);return}}for(var p in n)d=n[p],n.hasOwnProperty(p)&&d!=null&&!l.hasOwnProperty(p)&&P(e,t,p,null,l,d);for(v in l)d=l[v],c=n[v],!l.hasOwnProperty(v)||d===c||d==null&&c==null||P(e,t,v,d,l,c)}function Pf(e){switch(e){case"css":case"script":case"font":case"img":case"image":case"input":case"link":return!0;default:return!1}}function r1(){if(typeof performance.getEntriesByType=="function"){for(var e=0,t=0,n=performance.getEntriesByType("resource"),l=0;l<n.length;l++){var i=n[l],a=i.transferSize,u=i.initiatorType,o=i.duration;if(a&&o&&Pf(u)){for(u=0,o=i.responseEnd,l+=1;l<n.length;l++){var s=n[l],r=s.startTime;if(r>o)break;var m=s.transferSize,v=s.initiatorType;m&&Pf(v)&&(s=s.responseEnd,u+=m*(s<o?1:(o-r)/(s-r)))}if(--l,t+=8*(a+u)/(i.duration/1e3),e++,10<e)break}}if(0<e)return t/e/1e6}return navigator.connection&&(e=navigator.connection.downlink,typeof e=="number")?e:5}var Ys=null,Qs=null;function Du(e){return e.nodeType===9?e:e.ownerDocument}function If(e){switch(e){case"http://www.w3.org/2000/svg":return 1;case"http://www.w3.org/1998/Math/MathML":return 2;default:return 0}}function qg(e,t){if(e===0)switch(t){case"svg":return 1;case"math":return 2;default:return 0}return e===1&&t==="foreignObject"?0:e}function Xs(e,t){return e==="textarea"||e==="noscript"||typeof t.children=="string"||typeof t.children=="number"||typeof t.children=="bigint"||typeof t.dangerouslySetInnerHTML=="object"&&t.dangerouslySetInnerHTML!==null&&t.dangerouslySetInnerHTML.__html!=null}var ns=null;function c1(){var e=window.event;return e&&e.type==="popstate"?e===ns?!1:(ns=e,!0):(ns=null,!1)}var jg=typeof setTimeout=="function"?setTimeout:void 0,f1=typeof clearTimeout=="function"?clearTimeout:void 0,ed=typeof Promise=="function"?Promise:void 0,d1=typeof queueMicrotask=="function"?queueMicrotask:typeof ed<"u"?function(e){return ed.resolve(null).then(e).catch(p1)}:jg;function p1(e){setTimeout(function(){throw e})}function jn(e){return e==="head"}function td(e,t){var n=t,l=0;do{var i=n.nextSibling;if(e.removeChild(n),i&&i.nodeType===8)if(n=i.data,n==="/$"||n==="/&"){if(l===0){e.removeChild(i),ii(t);return}l--}else if(n==="$"||n==="$?"||n==="$~"||n==="$!"||n==="&")l++;else if(n==="html")Gi(e.ownerDocument.documentElement);else if(n==="head"){n=e.ownerDocument.head,Gi(n);for(var a=n.firstChild;a;){var u=a.nextSibling,o=a.nodeName;a[ua]||o==="SCRIPT"||o==="STYLE"||o==="LINK"&&a.rel.toLowerCase()==="stylesheet"||n.removeChild(a),a=u}}else n==="body"&&Gi(e.ownerDocument.body);n=i}while(n);ii(t)}function nd(e,t){var n=e;e=0;do{var l=n.nextSibling;if(n.nodeType===1?t?(n._stashedDisplay=n.style.display,n.style.display="none"):(n.style.display=n._stashedDisplay||"",n.getAttribute("style")===""&&n.removeAttribute("style")):n.nodeType===3&&(t?(n._stashedText=n.nodeValue,n.nodeValue=""):n.nodeValue=n._stashedText||""),l&&l.nodeType===8)if(n=l.data,n==="/$"){if(e===0)break;e--}else n!=="$"&&n!=="$?"&&n!=="$~"&&n!=="$!"||e++;n=l}while(n)}function $s(e){var t=e.firstChild;for(t&&t.nodeType===10&&(t=t.nextSibling);t;){var n=t;switch(t=t.nextSibling,n.nodeName){case"HTML":case"HEAD":case"BODY":$s(n),ir(n);continue;case"SCRIPT":case"STYLE":continue;case"LINK":if(n.rel.toLowerCase()==="stylesheet")continue}e.removeChild(n)}}function g1(e,t,n,l){for(;e.nodeType===1;){var i=n;if(e.nodeName.toLowerCase()!==t.toLowerCase()){if(!l&&(e.nodeName!=="INPUT"||e.type!=="hidden"))break}else if(l){if(!e[ua])switch(t){case"meta":if(!e.hasAttribute("itemprop"))break;return e;case"link":if(a=e.getAttribute("rel"),a==="stylesheet"&&e.hasAttribute("data-precedence"))break;if(a!==i.rel||e.getAttribute("href")!==(i.href==null||i.href===""?null:i.href)||e.getAttribute("crossorigin")!==(i.crossOrigin==null?null:i.crossOrigin)||e.getAttribute("title")!==(i.title==null?null:i.title))break;return e;case"style":if(e.hasAttribute("data-precedence"))break;return e;case"script":if(a=e.getAttribute("src"),(a!==(i.src==null?null:i.src)||e.getAttribute("type")!==(i.type==null?null:i.type)||e.getAttribute("crossorigin")!==(i.crossOrigin==null?null:i.crossOrigin))&&a&&e.hasAttribute("async")&&!e.hasAttribute("itemprop"))break;return e;default:return e}}else if(t==="input"&&e.type==="hidden"){var a=i.name==null?null:""+i.name;if(i.type==="hidden"&&e.getAttribute("name")===a)return e}else return e;if(e=Et(e.nextSibling),e===null)break}return null}function m1(e,t,n){if(t==="")return null;for(;e.nodeType!==3;)if((e.nodeType!==1||e.nodeName!=="INPUT"||e.type!=="hidden")&&!n||(e=Et(e.nextSibling),e===null))return null;return e}function Yg(e,t){for(;e.nodeType!==8;)if((e.nodeType!==1||e.nodeName!=="INPUT"||e.type!=="hidden")&&!t||(e=Et(e.nextSibling),e===null))return null;return e}function Zs(e){return e.data==="$?"||e.data==="$~"}function Ks(e){return e.data==="$!"||e.data==="$?"&&e.ownerDocument.readyState!=="loading"}function h1(e,t){var n=e.ownerDocument;if(e.data==="$~")e._reactRetry=t;else if(e.data!=="$?"||n.readyState!=="loading")t();else{var l=function(){t(),n.removeEventListener("DOMContentLoaded",l)};n.addEventListener("DOMContentLoaded",l),e._reactRetry=l}}function Et(e){for(;e!=null;e=e.nextSibling){var t=e.nodeType;if(t===1||t===3)break;if(t===8){if(t=e.data,t==="$"||t==="$!"||t==="$?"||t==="$~"||t==="&"||t==="F!"||t==="F")break;if(t==="/$"||t==="/&")return null}}return e}var Js=null;function ld(e){e=e.nextSibling;for(var t=0;e;){if(e.nodeType===8){var n=e.data;if(n==="/$"||n==="/&"){if(t===0)return Et(e.nextSibling);t--}else n!=="$"&&n!=="$!"&&n!=="$?"&&n!=="$~"&&n!=="&"||t++}e=e.nextSibling}return null}function id(e){e=e.previousSibling;for(var t=0;e;){if(e.nodeType===8){var n=e.data;if(n==="$"||n==="$!"||n==="$?"||n==="$~"||n==="&"){if(t===0)return e;t--}else n!=="/$"&&n!=="/&"||t++}e=e.previousSibling}return null}function Qg(e,t,n){switch(t=Du(n),e){case"html":if(e=t.documentElement,!e)throw Error(C(452));return e;case"head":if(e=t.head,!e)throw Error(C(453));return e;case"body":if(e=t.body,!e)throw Error(C(454));return e;default:throw Error(C(451))}}function Gi(e){for(var t=e.attributes;t.length;)e.removeAttributeNode(t[0]);ir(e)}var wt=new Map,ad=new Set;function Tu(e){return typeof e.getRootNode=="function"?e.getRootNode():e.nodeType===9?e:e.ownerDocument}var sn=Z.d;Z.d={f:v1,r:y1,D:b1,C:S1,L:x1,m:C1,X:E1,S:_1,M:w1};function v1(){var e=sn.f(),t=$u();return e||t}function y1(e){var t=ui(e);t!==null&&t.tag===5&&t.type==="form"?Vp(t):sn.r(e)}var ci=typeof document>"u"?null:document;function Xg(e,t,n){var l=ci;if(l&&typeof t=="string"&&t){var i=St(t);i='link[rel="'+e+'"][href="'+i+'"]',typeof n=="string"&&(i+='[crossorigin="'+n+'"]'),ad.has(i)||(ad.add(i),e={rel:e,crossOrigin:n,href:t},l.querySelector(i)===null&&(t=l.createElement("link"),Re(t,"link",e),Ae(t),l.head.appendChild(t)))}}function b1(e){sn.D(e),Xg("dns-prefetch",e,null)}function S1(e,t){sn.C(e,t),Xg("preconnect",e,t)}function x1(e,t,n){sn.L(e,t,n);var l=ci;if(l&&e&&t){var i='link[rel="preload"][as="'+St(t)+'"]';t==="image"&&n&&n.imageSrcSet?(i+='[imagesrcset="'+St(n.imageSrcSet)+'"]',typeof n.imageSizes=="string"&&(i+='[imagesizes="'+St(n.imageSizes)+'"]')):i+='[href="'+St(e)+'"]';var a=i;switch(t){case"style":a=li(e);break;case"script":a=fi(e)}wt.has(a)||(e=oe({rel:"preload",href:t==="image"&&n&&n.imageSrcSet?void 0:e,as:t},n),wt.set(a,e),l.querySelector(i)!==null||t==="style"&&l.querySelector(da(a))||t==="script"&&l.querySelector(pa(a))||(t=l.createElement("link"),Re(t,"link",e),Ae(t),l.head.appendChild(t)))}}function C1(e,t){sn.m(e,t);var n=ci;if(n&&e){var l=t&&typeof t.as=="string"?t.as:"script",i='link[rel="modulepreload"][as="'+St(l)+'"][href="'+St(e)+'"]',a=i;switch(l){case"audioworklet":case"paintworklet":case"serviceworker":case"sharedworker":case"worker":case"script":a=fi(e)}if(!wt.has(a)&&(e=oe({rel:"modulepreload",href:e},t),wt.set(a,e),n.querySelector(i)===null)){switch(l){case"audioworklet":case"paintworklet":case"serviceworker":case"sharedworker":case"worker":case"script":if(n.querySelector(pa(a)))return}l=n.createElement("link"),Re(l,"link",e),Ae(l),n.head.appendChild(l)}}}function _1(e,t,n){sn.S(e,t,n);var l=ci;if(l&&e){var i=Gl(l).hoistableStyles,a=li(e);t=t||"default";var u=i.get(a);if(!u){var o={loading:0,preload:null};if(u=l.querySelector(da(a)))o.loading=5;else{e=oe({rel:"stylesheet",href:e,"data-precedence":t},n),(n=wt.get(a))&&jr(e,n);var s=u=l.createElement("link");Ae(s),Re(s,"link",e),s._p=new Promise(function(r,m){s.onload=r,s.onerror=m}),s.addEventListener("load",function(){o.loading|=1}),s.addEventListener("error",function(){o.loading|=2}),o.loading|=4,nu(u,t,l)}u={type:"stylesheet",instance:u,count:1,state:o},i.set(a,u)}}}function E1(e,t){sn.X(e,t);var n=ci;if(n&&e){var l=Gl(n).hoistableScripts,i=fi(e),a=l.get(i);a||(a=n.querySelector(pa(i)),a||(e=oe({src:e,async:!0},t),(t=wt.get(i))&&Yr(e,t),a=n.createElement("script"),Ae(a),Re(a,"link",e),n.head.appendChild(a)),a={type:"script",instance:a,count:1,state:null},l.set(i,a))}}function w1(e,t){sn.M(e,t);var n=ci;if(n&&e){var l=Gl(n).hoistableScripts,i=fi(e),a=l.get(i);a||(a=n.querySelector(pa(i)),a||(e=oe({src:e,async:!0,type:"module"},t),(t=wt.get(i))&&Yr(e,t),a=n.createElement("script"),Ae(a),Re(a,"link",e),n.head.appendChild(a)),a={type:"script",instance:a,count:1,state:null},l.set(i,a))}}function ud(e,t,n,l){var i=(i=Dn.current)?Tu(i):null;if(!i)throw Error(C(446));switch(e){case"meta":case"title":return null;case"style":return typeof n.precedence=="string"&&typeof n.href=="string"?(t=li(n.href),n=Gl(i).hoistableStyles,l=n.get(t),l||(l={type:"style",instance:null,count:0,state:null},n.set(t,l)),l):{type:"void",instance:null,count:0,state:null};case"link":if(n.rel==="stylesheet"&&typeof n.href=="string"&&typeof n.precedence=="string"){e=li(n.href);var a=Gl(i).hoistableStyles,u=a.get(e);if(u||(i=i.ownerDocument||i,u={type:"stylesheet",instance:null,count:0,state:{loading:0,preload:null}},a.set(e,u),(a=i.querySelector(da(e)))&&!a._p&&(u.instance=a,u.state.loading=5),wt.has(e)||(n={rel:"preload",as:"style",href:n.href,crossOrigin:n.crossOrigin,integrity:n.integrity,media:n.media,hrefLang:n.hrefLang,referrerPolicy:n.referrerPolicy},wt.set(e,n),a||M1(i,e,n,u.state))),t&&l===null)throw Error(C(528,""));return u}if(t&&l!==null)throw Error(C(529,""));return null;case"script":return t=n.async,n=n.src,typeof n=="string"&&t&&typeof t!="function"&&typeof t!="symbol"?(t=fi(n),n=Gl(i).hoistableScripts,l=n.get(t),l||(l={type:"script",instance:null,count:0,state:null},n.set(t,l)),l):{type:"void",instance:null,count:0,state:null};default:throw Error(C(444,e))}}function li(e){return'href="'+St(e)+'"'}function da(e){return'link[rel="stylesheet"]['+e+"]"}function $g(e){return oe({},e,{"data-precedence":e.precedence,precedence:null})}function M1(e,t,n,l){e.querySelector('link[rel="preload"][as="style"]['+t+"]")?l.loading=1:(t=e.createElement("link"),l.preload=t,t.addEventListener("load",function(){return l.loading|=1}),t.addEventListener("error",function(){return l.loading|=2}),Re(t,"link",n),Ae(t),e.head.appendChild(t))}function fi(e){return'[src="'+St(e)+'"]'}function pa(e){return"script[async]"+e}function od(e,t,n){if(t.count++,t.instance===null)switch(t.type){case"style":var l=e.querySelector('style[data-href~="'+St(n.href)+'"]');if(l)return t.instance=l,Ae(l),l;var i=oe({},n,{"data-href":n.href,"data-precedence":n.precedence,href:null,precedence:null});return l=(e.ownerDocument||e).createElement("style"),Ae(l),Re(l,"style",i),nu(l,n.precedence,e),t.instance=l;case"stylesheet":i=li(n.href);var a=e.querySelector(da(i));if(a)return t.state.loading|=4,t.instance=a,Ae(a),a;l=$g(n),(i=wt.get(i))&&jr(l,i),a=(e.ownerDocument||e).createElement("link"),Ae(a);var u=a;return u._p=new Promise(function(o,s){u.onload=o,u.onerror=s}),Re(a,"link",l),t.state.loading|=4,nu(a,n.precedence,e),t.instance=a;case"script":return a=fi(n.src),(i=e.querySelector(pa(a)))?(t.instance=i,Ae(i),i):(l=n,(i=wt.get(a))&&(l=oe({},n),Yr(l,i)),e=e.ownerDocument||e,i=e.createElement("script"),Ae(i),Re(i,"link",l),e.head.appendChild(i),t.instance=i);case"void":return null;default:throw Error(C(443,t.type))}else t.type==="stylesheet"&&(t.state.loading&4)===0&&(l=t.instance,t.state.loading|=4,nu(l,n.precedence,e));return t.instance}function nu(e,t,n){for(var l=n.querySelectorAll('link[rel="stylesheet"][data-precedence],style[data-precedence]'),i=l.length?l[l.length-1]:null,a=i,u=0;u<l.length;u++){var o=l[u];if(o.dataset.precedence===t)a=o;else if(a!==i)break}a?a.parentNode.insertBefore(e,a.nextSibling):(t=n.nodeType===9?n.head:n,t.insertBefore(e,t.firstChild))}function jr(e,t){e.crossOrigin==null&&(e.crossOrigin=t.crossOrigin),e.referrerPolicy==null&&(e.referrerPolicy=t.referrerPolicy),e.title==null&&(e.title=t.title)}function Yr(e,t){e.crossOrigin==null&&(e.crossOrigin=t.crossOrigin),e.referrerPolicy==null&&(e.referrerPolicy=t.referrerPolicy),e.integrity==null&&(e.integrity=t.integrity)}var lu=null;function sd(e,t,n){if(lu===null){var l=new Map,i=lu=new Map;i.set(n,l)}else i=lu,l=i.get(n),l||(l=new Map,i.set(n,l));if(l.has(e))return l;for(l.set(e,null),n=n.getElementsByTagName(e),i=0;i<n.length;i++){var a=n[i];if(!(a[ua]||a[Oe]||e==="link"&&a.getAttribute("rel")==="stylesheet")&&a.namespaceURI!=="http://www.w3.org/2000/svg"){var u=a.getAttribute(t)||"";u=e+u;var o=l.get(u);o?o.push(a):l.set(u,[a])}}return l}function rd(e,t,n){e=e.ownerDocument||e,e.head.insertBefore(n,t==="title"?e.querySelector("head > title"):null)}function z1(e,t,n){if(n===1||t.itemProp!=null)return!1;switch(e){case"meta":case"title":return!0;case"style":if(typeof t.precedence!="string"||typeof t.href!="string"||t.href==="")break;return!0;case"link":if(typeof t.rel!="string"||typeof t.href!="string"||t.href===""||t.onLoad||t.onError)break;switch(t.rel){case"stylesheet":return e=t.disabled,typeof t.precedence=="string"&&e==null;default:return!0}case"script":if(t.async&&typeof t.async!="function"&&typeof t.async!="symbol"&&!t.onLoad&&!t.onError&&t.src&&typeof t.src=="string")return!0}return!1}function Zg(e){return!(e.type==="stylesheet"&&(e.state.loading&3)===0)}function A1(e,t,n,l){if(n.type==="stylesheet"&&(typeof l.media!="string"||matchMedia(l.media).matches!==!1)&&(n.state.loading&4)===0){if(n.instance===null){var i=li(l.href),a=t.querySelector(da(i));if(a){t=a._p,t!==null&&typeof t=="object"&&typeof t.then=="function"&&(e.count++,e=Fu.bind(e),t.then(e,e)),n.state.loading|=4,n.instance=a,Ae(a);return}a=t.ownerDocument||t,l=$g(l),(i=wt.get(i))&&jr(l,i),a=a.createElement("link"),Ae(a);var u=a;u._p=new Promise(function(o,s){u.onload=o,u.onerror=s}),Re(a,"link",l),n.instance=a}e.stylesheets===null&&(e.stylesheets=new Map),e.stylesheets.set(n,t),(t=n.state.preload)&&(n.state.loading&3)===0&&(e.count++,n=Fu.bind(e),t.addEventListener("load",n),t.addEventListener("error",n))}}var ls=0;function D1(e,t){return e.stylesheets&&e.count===0&&iu(e,e.stylesheets),0<e.count||0<e.imgCount?function(n){var l=setTimeout(function(){if(e.stylesheets&&iu(e,e.stylesheets),e.unsuspend){var a=e.unsuspend;e.unsuspend=null,a()}},6e4+t);0<e.imgBytes&&ls===0&&(ls=62500*r1());var i=setTimeout(function(){if(e.waitingForImages=!1,e.count===0&&(e.stylesheets&&iu(e,e.stylesheets),e.unsuspend)){var a=e.unsuspend;e.unsuspend=null,a()}},(e.imgBytes>ls?50:800)+t);return e.unsuspend=n,function(){e.unsuspend=null,clearTimeout(l),clearTimeout(i)}}:null}function Fu(){if(this.count--,this.count===0&&(this.imgCount===0||!this.waitingForImages)){if(this.stylesheets)iu(this,this.stylesheets);else if(this.unsuspend){var e=this.unsuspend;this.unsuspend=null,e()}}}var Nu=null;function iu(e,t){e.stylesheets=null,e.unsuspend!==null&&(e.count++,Nu=new Map,t.forEach(T1,e),Nu=null,Fu.call(e))}function T1(e,t){if(!(t.state.loading&4)){var n=Nu.get(e);if(n)var l=n.get(null);else{n=new Map,Nu.set(e,n);for(var i=e.querySelectorAll("link[data-precedence],style[data-precedence]"),a=0;a<i.length;a++){var u=i[a];(u.nodeName==="LINK"||u.getAttribute("media")!=="not all")&&(n.set(u.dataset.precedence,u),l=u)}l&&n.set(null,l)}i=t.instance,u=i.getAttribute("data-precedence"),a=n.get(u)||l,a===l&&n.set(null,i),n.set(u,i),this.count++,l=Fu.bind(this),i.addEventListener("load",l),i.addEventListener("error",l),a?a.parentNode.insertBefore(i,a.nextSibling):(e=e.nodeType===9?e.head:e,e.insertBefore(i,e.firstChild)),t.state.loading|=4}}var Ii={$$typeof:Jt,Provider:null,Consumer:null,_currentValue:tl,_currentValue2:tl,_threadCount:0};function F1(e,t,n,l,i,a,u,o,s){this.tag=1,this.containerInfo=e,this.pingCache=this.current=this.pendingChildren=null,this.timeoutHandle=-1,this.callbackNode=this.next=this.pendingContext=this.context=this.cancelPendingCommit=null,this.callbackPriority=0,this.expirationTimes=Do(-1),this.entangledLanes=this.shellSuspendCounter=this.errorRecoveryDisabledLanes=this.expiredLanes=this.warmLanes=this.pingedLanes=this.suspendedLanes=this.pendingLanes=0,this.entanglements=Do(0),this.hiddenUpdates=Do(null),this.identifierPrefix=l,this.onUncaughtError=i,this.onCaughtError=a,this.onRecoverableError=u,this.pooledCache=null,this.pooledCacheLanes=0,this.formState=s,this.incompleteTransitions=new Map}function Kg(e,t,n,l,i,a,u,o,s,r,m,v){return e=new F1(e,t,n,u,s,r,m,v,o),t=1,a===!0&&(t|=24),a=at(3,null,null,t),e.current=a,a.stateNode=e,t=hr(),t.refCount++,e.pooledCache=t,t.refCount++,a.memoizedState={element:l,isDehydrated:n,cache:t},br(a),e}function Jg(e){return e?(e=Ul,e):Ul}function Wg(e,t,n,l,i,a){i=Jg(i),l.context===null?l.context=i:l.pendingContext=i,l=Fn(t),l.payload={element:n},a=a===void 0?null:a,a!==null&&(l.callback=a),n=Nn(e,l,t),n!==null&&(Je(n,e,t),Oi(n,e,t))}function cd(e,t){if(e=e.memoizedState,e!==null&&e.dehydrated!==null){var n=e.retryLane;e.retryLane=n!==0&&n<t?n:t}}function Qr(e,t){cd(e,t),(e=e.alternate)&&cd(e,t)}function Pg(e){if(e.tag===13||e.tag===31){var t=gl(e,67108864);t!==null&&Je(t,e,67108864),Qr(e,67108864)}}function fd(e){if(e.tag===13||e.tag===31){var t=ct();t=nr(t);var n=gl(e,t);n!==null&&Je(n,e,t),Qr(e,t)}}var Ou=!0;function N1(e,t,n,l){var i=B.T;B.T=null;var a=Z.p;try{Z.p=2,Xr(e,t,n,l)}finally{Z.p=a,B.T=i}}function O1(e,t,n,l){var i=B.T;B.T=null;var a=Z.p;try{Z.p=8,Xr(e,t,n,l)}finally{Z.p=a,B.T=i}}function Xr(e,t,n,l){if(Ou){var i=Ws(l);if(i===null)ts(e,t,l,Bu,n),dd(e,l);else if(H1(i,e,t,n,l))l.stopPropagation();else if(dd(e,l),t&4&&-1<B1.indexOf(e)){for(;i!==null;){var a=ui(i);if(a!==null)switch(a.tag){case 3:if(a=a.stateNode,a.current.memoizedState.isDehydrated){var u=Pn(a.pendingLanes);if(u!==0){var o=a;for(o.pendingLanes|=2,o.entangledLanes|=2;u;){var s=1<<31-rt(u);o.entanglements[1]|=s,u&=~s}kt(a),($&6)===0&&(_u=ot()+500,fa(0,!1))}}break;case 31:case 13:o=gl(a,2),o!==null&&Je(o,a,2),$u(),Qr(a,2)}if(a=Ws(l),a===null&&ts(e,t,l,Bu,n),a===i)break;i=a}i!==null&&l.stopPropagation()}else ts(e,t,l,null,n)}}function Ws(e){return e=ur(e),$r(e)}var Bu=null;function $r(e){if(Bu=null,e=Fl(e),e!==null){var t=na(e);if(t===null)e=null;else{var n=t.tag;if(n===13){if(e=yd(t),e!==null)return e;e=null}else if(n===31){if(e=bd(t),e!==null)return e;e=null}else if(n===3){if(t.stateNode.current.memoizedState.isDehydrated)return t.tag===3?t.stateNode.containerInfo:null;e=null}else t!==e&&(e=null)}}return Bu=e,null}function Ig(e){switch(e){case"beforetoggle":case"cancel":case"click":case"close":case"contextmenu":case"copy":case"cut":case"auxclick":case"dblclick":case"dragend":case"dragstart":case"drop":case"focusin":case"focusout":case"input":case"invalid":case"keydown":case"keypress":case"keyup":case"mousedown":case"mouseup":case"paste":case"pause":case"play":case"pointercancel":case"pointerdown":case"pointerup":case"ratechange":case"reset":case"resize":case"seeked":case"submit":case"toggle":case"touchcancel":case"touchend":case"touchstart":case"volumechange":case"change":case"selectionchange":case"textInput":case"compositionstart":case"compositionend":case"compositionupdate":case"beforeblur":case"afterblur":case"beforeinput":case"blur":case"fullscreenchange":case"focus":case"hashchange":case"popstate":case"select":case"selectstart":return 2;case"drag":case"dragenter":case"dragexit":case"dragleave":case"dragover":case"mousemove":case"mouseout":case"mouseover":case"pointermove":case"pointerout":case"pointerover":case"scroll":case"touchmove":case"wheel":case"mouseenter":case"mouseleave":case"pointerenter":case"pointerleave":return 8;case"message":switch(x0()){case _d:return 2;case Ed:return 8;case ru:case C0:return 32;case wd:return 268435456;default:return 32}default:return 32}}var Ps=!1,Hn=null,Rn=null,Un=null,ea=new Map,ta=new Map,_n=[],B1="mousedown mouseup touchcancel touchend touchstart auxclick dblclick pointercancel pointerdown pointerup dragend dragstart drop compositionend compositionstart keydown keypress keyup input textInput copy cut paste click change contextmenu reset".split(" ");function dd(e,t){switch(e){case"focusin":case"focusout":Hn=null;break;case"dragenter":case"dragleave":Rn=null;break;case"mouseover":case"mouseout":Un=null;break;case"pointerover":case"pointerout":ea.delete(t.pointerId);break;case"gotpointercapture":case"lostpointercapture":ta.delete(t.pointerId)}}function Ci(e,t,n,l,i,a){return e===null||e.nativeEvent!==a?(e={blockedOn:t,domEventName:n,eventSystemFlags:l,nativeEvent:a,targetContainers:[i]},t!==null&&(t=ui(t),t!==null&&Pg(t)),e):(e.eventSystemFlags|=l,t=e.targetContainers,i!==null&&t.indexOf(i)===-1&&t.push(i),e)}function H1(e,t,n,l,i){switch(t){case"focusin":return Hn=Ci(Hn,e,t,n,l,i),!0;case"dragenter":return Rn=Ci(Rn,e,t,n,l,i),!0;case"mouseover":return Un=Ci(Un,e,t,n,l,i),!0;case"pointerover":var a=i.pointerId;return ea.set(a,Ci(ea.get(a)||null,e,t,n,l,i)),!0;case"gotpointercapture":return a=i.pointerId,ta.set(a,Ci(ta.get(a)||null,e,t,n,l,i)),!0}return!1}function em(e){var t=Fl(e.target);if(t!==null){var n=na(t);if(n!==null){if(t=n.tag,t===13){if(t=yd(n),t!==null){e.blockedOn=t,Zc(e.priority,function(){fd(n)});return}}else if(t===31){if(t=bd(n),t!==null){e.blockedOn=t,Zc(e.priority,function(){fd(n)});return}}else if(t===3&&n.stateNode.current.memoizedState.isDehydrated){e.blockedOn=n.tag===3?n.stateNode.containerInfo:null;return}}}e.blockedOn=null}function au(e){if(e.blockedOn!==null)return!1;for(var t=e.targetContainers;0<t.length;){var n=Ws(e.nativeEvent);if(n===null){n=e.nativeEvent;var l=new n.constructor(n.type,n);hs=l,n.target.dispatchEvent(l),hs=null}else return t=ui(n),t!==null&&Pg(t),e.blockedOn=n,!1;t.shift()}return!0}function pd(e,t,n){au(e)&&n.delete(t)}function R1(){Ps=!1,Hn!==null&&au(Hn)&&(Hn=null),Rn!==null&&au(Rn)&&(Rn=null),Un!==null&&au(Un)&&(Un=null),ea.forEach(pd),ta.forEach(pd)}function ja(e,t){e.blockedOn===t&&(e.blockedOn=null,Ps||(Ps=!0,we.unstable_scheduleCallback(we.unstable_NormalPriority,R1)))}var Ya=null;function gd(e){Ya!==e&&(Ya=e,we.unstable_scheduleCallback(we.unstable_NormalPriority,function(){Ya===e&&(Ya=null);for(var t=0;t<e.length;t+=3){var n=e[t],l=e[t+1],i=e[t+2];if(typeof l!="function"){if($r(l||n)===null)continue;break}var a=ui(n);a!==null&&(e.splice(t,3),t-=3,Ns(a,{pending:!0,data:i,method:n.method,action:l},l,i))}}))}function ii(e){function t(s){return ja(s,e)}Hn!==null&&ja(Hn,e),Rn!==null&&ja(Rn,e),Un!==null&&ja(Un,e),ea.forEach(t),ta.forEach(t);for(var n=0;n<_n.length;n++){var l=_n[n];l.blockedOn===e&&(l.blockedOn=null)}for(;0<_n.length&&(n=_n[0],n.blockedOn===null);)em(n),n.blockedOn===null&&_n.shift();if(n=(e.ownerDocument||e).$$reactFormReplay,n!=null)for(l=0;l<n.length;l+=3){var i=n[l],a=n[l+1],u=i[We]||null;if(typeof a=="function")u||gd(n);else if(u){var o=null;if(a&&a.hasAttribute("formAction")){if(i=a,u=a[We]||null)o=u.formAction;else if($r(i)!==null)continue}else o=u.action;typeof o=="function"?n[l+1]=o:(n.splice(l,3),l-=3),gd(n)}}}function tm(){function e(a){a.canIntercept&&a.info==="react-transition"&&a.intercept({handler:function(){return new Promise(function(u){return i=u})},focusReset:"manual",scroll:"manual"})}function t(){i!==null&&(i(),i=null),l||setTimeout(n,20)}function n(){if(!l&&!navigation.transition){var a=navigation.currentEntry;a&&a.url!=null&&navigation.navigate(a.url,{state:a.getState(),info:"react-transition",history:"replace"})}}if(typeof navigation=="object"){var l=!1,i=null;return navigation.addEventListener("navigate",e),navigation.addEventListener("navigatesuccess",t),navigation.addEventListener("navigateerror",t),setTimeout(n,100),function(){l=!0,navigation.removeEventListener("navigate",e),navigation.removeEventListener("navigatesuccess",t),navigation.removeEventListener("navigateerror",t),i!==null&&(i(),i=null)}}}function Zr(e){this._internalRoot=e}Ju.prototype.render=Zr.prototype.render=function(e){var t=this._internalRoot;if(t===null)throw Error(C(409));var n=t.current,l=ct();Wg(n,l,e,t,null,null)};Ju.prototype.unmount=Zr.prototype.unmount=function(){var e=this._internalRoot;if(e!==null){this._internalRoot=null;var t=e.containerInfo;Wg(e.current,2,null,e,null,null),$u(),t[ai]=null}};function Ju(e){this._internalRoot=e}Ju.prototype.unstable_scheduleHydration=function(e){if(e){var t=Td();e={blockedOn:null,target:e,priority:t};for(var n=0;n<_n.length&&t!==0&&t<_n[n].priority;n++);_n.splice(n,0,e),n===0&&em(e)}};var md=hd.version;if(md!=="19.2.0")throw Error(C(527,md,"19.2.0"));Z.findDOMNode=function(e){var t=e._reactInternals;if(t===void 0)throw typeof e.render=="function"?Error(C(188)):(e=Object.keys(e).join(","),Error(C(268,e)));return e=g0(t),e=e!==null?Sd(e):null,e=e===null?null:e.stateNode,e};var U1={bundleType:0,version:"19.2.0",rendererPackageName:"react-dom",currentDispatcherRef:B,reconcilerVersion:"19.2.0"};if(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__<"u"&&(_i=__REACT_DEVTOOLS_GLOBAL_HOOK__,!_i.isDisabled&&_i.supportsFiber))try{la=_i.inject(U1),st=_i}catch{}var _i;Wu.createRoot=function(e,t){if(!vd(e))throw Error(C(299));var n=!1,l="",i=Xp,a=$p,u=Zp;return t!=null&&(t.unstable_strictMode===!0&&(n=!0),t.identifierPrefix!==void 0&&(l=t.identifierPrefix),t.onUncaughtError!==void 0&&(i=t.onUncaughtError),t.onCaughtError!==void 0&&(a=t.onCaughtError),t.onRecoverableError!==void 0&&(u=t.onRecoverableError)),t=Kg(e,1,!1,null,null,n,l,null,i,a,u,tm),e[ai]=t.current,qr(e),new Zr(t)};Wu.hydrateRoot=function(e,t,n){if(!vd(e))throw Error(C(299));var l=!1,i="",a=Xp,u=$p,o=Zp,s=null;return n!=null&&(n.unstable_strictMode===!0&&(l=!0),n.identifierPrefix!==void 0&&(i=n.identifierPrefix),n.onUncaughtError!==void 0&&(a=n.onUncaughtError),n.onCaughtError!==void 0&&(u=n.onCaughtError),n.onRecoverableError!==void 0&&(o=n.onRecoverableError),n.formState!==void 0&&(s=n.formState)),t=Kg(e,1,!0,t,n??null,l,i,s,a,u,o,tm),t.context=Jg(null),n=t.current,l=ct(),l=nr(l),i=Fn(l),i.callback=null,Nn(n,i,l),n=l,t.current.lanes=n,aa(t,n),kt(t),e[ai]=t.current,qr(e),new Ju(t)};Wu.version="19.2.0"});var am=gn((Qv,im)=>{"use strict";function lm(){if(!(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__>"u"||typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE!="function"))try{__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(lm)}catch(e){console.error(e)}}lm(),im.exports=nm()});var Rv={};Qm(Rv,{render:()=>Bv,unmount:()=>Hv});var Bm=bl(mn(),1),Hm=bl(am(),1);var g=bl(mn(),1);var ha=bl(mn(),1);function Yn(e,t){return typeof e=="function"?e(t):e}function pt(e,t){return n=>{t.setState(l=>({...l,[e]:Yn(n,l[e])}))}}function to(e){return e instanceof Function}function V1(e){return Array.isArray(e)&&e.every(t=>typeof t=="number")}function L1(e,t){let n=[],l=i=>{i.forEach(a=>{n.push(a);let u=t(a);u!=null&&u.length&&l(u)})};return l(e),n}function H(e,t,n){let l=[],i;return a=>{let u;n.key&&n.debug&&(u=Date.now());let o=e(a);if(!(o.length!==l.length||o.some((m,v)=>l[v]!==m)))return i;l=o;let r;if(n.key&&n.debug&&(r=Date.now()),i=t(...o),n==null||n.onChange==null||n.onChange(i),n.key&&n.debug&&n!=null&&n.debug()){let m=Math.round((Date.now()-u)*100)/100,v=Math.round((Date.now()-r)*100)/100,d=v/16,c=(S,x)=>{for(S=String(S);S.length<x;)S=" "+S;return S};console.info(`%c\u23F1 ${c(v,5)} /${c(m,5)} ms`,`
            font-size: .6rem;
            font-weight: bold;
            color: hsl(${Math.max(0,Math.min(120-120*d,120))}deg 100% 31%);`,n?.key)}return i}}function R(e,t,n,l){return{debug:()=>{var i;return(i=e?.debugAll)!=null?i:e[t]},key:!1,onChange:l}}function k1(e,t,n,l){let i=()=>{var u;return(u=a.getValue())!=null?u:e.options.renderFallbackValue},a={id:`${t.id}_${n.id}`,row:t,column:n,getValue:()=>t.getValue(l),renderValue:i,getContext:H(()=>[e,n,t,a],(u,o,s,r)=>({table:u,column:o,row:s,cell:r,getValue:r.getValue,renderValue:r.renderValue}),R(e.options,"debugCells","cell.getContext"))};return e._features.forEach(u=>{u.createCell==null||u.createCell(a,n,t,e)},{}),a}function G1(e,t,n,l){var i,a;let o={...e._getDefaultColumnDef(),...t},s=o.accessorKey,r=(i=(a=o.id)!=null?a:s?typeof String.prototype.replaceAll=="function"?s.replaceAll(".","_"):s.replace(/\./g,"_"):void 0)!=null?i:typeof o.header=="string"?o.header:void 0,m;if(o.accessorFn?m=o.accessorFn:s&&(s.includes(".")?m=d=>{let c=d;for(let x of s.split(".")){var S;c=(S=c)==null?void 0:S[x]}return c}:m=d=>d[o.accessorKey]),!r)throw new Error;let v={id:`${String(r)}`,accessorFn:m,parent:l,depth:n,columnDef:o,columns:[],getFlatColumns:H(()=>[!0],()=>{var d;return[v,...(d=v.columns)==null?void 0:d.flatMap(c=>c.getFlatColumns())]},R(e.options,"debugColumns","column.getFlatColumns")),getLeafColumns:H(()=>[e._getOrderColumnsFn()],d=>{var c;if((c=v.columns)!=null&&c.length){let S=v.columns.flatMap(x=>x.getLeafColumns());return d(S)}return[v]},R(e.options,"debugColumns","column.getLeafColumns"))};for(let d of e._features)d.createColumn==null||d.createColumn(v,e);return v}var Le="debugHeaders";function um(e,t,n){var l;let a={id:(l=n.id)!=null?l:t.id,column:t,index:n.index,isPlaceholder:!!n.isPlaceholder,placeholderId:n.placeholderId,depth:n.depth,subHeaders:[],colSpan:0,rowSpan:0,headerGroup:null,getLeafHeaders:()=>{let u=[],o=s=>{s.subHeaders&&s.subHeaders.length&&s.subHeaders.map(o),u.push(s)};return o(a),u},getContext:()=>({table:e,header:a,column:t})};return e._features.forEach(u=>{u.createHeader==null||u.createHeader(a,e)}),a}var q1={createTable:e=>{e.getHeaderGroups=H(()=>[e.getAllColumns(),e.getVisibleLeafColumns(),e.getState().columnPinning.left,e.getState().columnPinning.right],(t,n,l,i)=>{var a,u;let o=(a=l?.map(v=>n.find(d=>d.id===v)).filter(Boolean))!=null?a:[],s=(u=i?.map(v=>n.find(d=>d.id===v)).filter(Boolean))!=null?u:[],r=n.filter(v=>!(l!=null&&l.includes(v.id))&&!(i!=null&&i.includes(v.id)));return Pu(t,[...o,...r,...s],e)},R(e.options,Le,"getHeaderGroups")),e.getCenterHeaderGroups=H(()=>[e.getAllColumns(),e.getVisibleLeafColumns(),e.getState().columnPinning.left,e.getState().columnPinning.right],(t,n,l,i)=>(n=n.filter(a=>!(l!=null&&l.includes(a.id))&&!(i!=null&&i.includes(a.id))),Pu(t,n,e,"center")),R(e.options,Le,"getCenterHeaderGroups")),e.getLeftHeaderGroups=H(()=>[e.getAllColumns(),e.getVisibleLeafColumns(),e.getState().columnPinning.left],(t,n,l)=>{var i;let a=(i=l?.map(u=>n.find(o=>o.id===u)).filter(Boolean))!=null?i:[];return Pu(t,a,e,"left")},R(e.options,Le,"getLeftHeaderGroups")),e.getRightHeaderGroups=H(()=>[e.getAllColumns(),e.getVisibleLeafColumns(),e.getState().columnPinning.right],(t,n,l)=>{var i;let a=(i=l?.map(u=>n.find(o=>o.id===u)).filter(Boolean))!=null?i:[];return Pu(t,a,e,"right")},R(e.options,Le,"getRightHeaderGroups")),e.getFooterGroups=H(()=>[e.getHeaderGroups()],t=>[...t].reverse(),R(e.options,Le,"getFooterGroups")),e.getLeftFooterGroups=H(()=>[e.getLeftHeaderGroups()],t=>[...t].reverse(),R(e.options,Le,"getLeftFooterGroups")),e.getCenterFooterGroups=H(()=>[e.getCenterHeaderGroups()],t=>[...t].reverse(),R(e.options,Le,"getCenterFooterGroups")),e.getRightFooterGroups=H(()=>[e.getRightHeaderGroups()],t=>[...t].reverse(),R(e.options,Le,"getRightFooterGroups")),e.getFlatHeaders=H(()=>[e.getHeaderGroups()],t=>t.map(n=>n.headers).flat(),R(e.options,Le,"getFlatHeaders")),e.getLeftFlatHeaders=H(()=>[e.getLeftHeaderGroups()],t=>t.map(n=>n.headers).flat(),R(e.options,Le,"getLeftFlatHeaders")),e.getCenterFlatHeaders=H(()=>[e.getCenterHeaderGroups()],t=>t.map(n=>n.headers).flat(),R(e.options,Le,"getCenterFlatHeaders")),e.getRightFlatHeaders=H(()=>[e.getRightHeaderGroups()],t=>t.map(n=>n.headers).flat(),R(e.options,Le,"getRightFlatHeaders")),e.getCenterLeafHeaders=H(()=>[e.getCenterFlatHeaders()],t=>t.filter(n=>{var l;return!((l=n.subHeaders)!=null&&l.length)}),R(e.options,Le,"getCenterLeafHeaders")),e.getLeftLeafHeaders=H(()=>[e.getLeftFlatHeaders()],t=>t.filter(n=>{var l;return!((l=n.subHeaders)!=null&&l.length)}),R(e.options,Le,"getLeftLeafHeaders")),e.getRightLeafHeaders=H(()=>[e.getRightFlatHeaders()],t=>t.filter(n=>{var l;return!((l=n.subHeaders)!=null&&l.length)}),R(e.options,Le,"getRightLeafHeaders")),e.getLeafHeaders=H(()=>[e.getLeftHeaderGroups(),e.getCenterHeaderGroups(),e.getRightHeaderGroups()],(t,n,l)=>{var i,a,u,o,s,r;return[...(i=(a=t[0])==null?void 0:a.headers)!=null?i:[],...(u=(o=n[0])==null?void 0:o.headers)!=null?u:[],...(s=(r=l[0])==null?void 0:r.headers)!=null?s:[]].map(m=>m.getLeafHeaders()).flat()},R(e.options,Le,"getLeafHeaders"))}};function Pu(e,t,n,l){var i,a;let u=0,o=function(d,c){c===void 0&&(c=1),u=Math.max(u,c),d.filter(S=>S.getIsVisible()).forEach(S=>{var x;(x=S.columns)!=null&&x.length&&o(S.columns,c+1)},0)};o(e);let s=[],r=(d,c)=>{let S={depth:c,id:[l,`${c}`].filter(Boolean).join("_"),headers:[]},x=[];d.forEach(w=>{let p=[...x].reverse()[0],f=w.column.depth===S.depth,h,b=!1;if(f&&w.column.parent?h=w.column.parent:(h=w.column,b=!0),p&&p?.column===h)p.subHeaders.push(w);else{let z=um(n,h,{id:[l,c,h.id,w?.id].filter(Boolean).join("_"),isPlaceholder:b,placeholderId:b?`${x.filter(_=>_.column===h).length}`:void 0,depth:c,index:x.length});z.subHeaders.push(w),x.push(z)}S.headers.push(w),w.headerGroup=S}),s.push(S),c>0&&r(x,c-1)},m=t.map((d,c)=>um(n,d,{depth:u,index:c}));r(m,u-1),s.reverse();let v=d=>d.filter(S=>S.column.getIsVisible()).map(S=>{let x=0,w=0,p=[0];S.subHeaders&&S.subHeaders.length?(p=[],v(S.subHeaders).forEach(h=>{let{colSpan:b,rowSpan:z}=h;x+=b,p.push(z)})):x=1;let f=Math.min(...p);return w=w+f,S.colSpan=x,S.rowSpan=w,{colSpan:x,rowSpan:w}});return v((i=(a=s[0])==null?void 0:a.headers)!=null?i:[]),s}var j1=(e,t,n,l,i,a,u)=>{let o={id:t,index:l,original:n,depth:i,parentId:u,_valuesCache:{},_uniqueValuesCache:{},getValue:s=>{if(o._valuesCache.hasOwnProperty(s))return o._valuesCache[s];let r=e.getColumn(s);if(r!=null&&r.accessorFn)return o._valuesCache[s]=r.accessorFn(o.original,l),o._valuesCache[s]},getUniqueValues:s=>{if(o._uniqueValuesCache.hasOwnProperty(s))return o._uniqueValuesCache[s];let r=e.getColumn(s);if(r!=null&&r.accessorFn)return r.columnDef.getUniqueValues?(o._uniqueValuesCache[s]=r.columnDef.getUniqueValues(o.original,l),o._uniqueValuesCache[s]):(o._uniqueValuesCache[s]=[o.getValue(s)],o._uniqueValuesCache[s])},renderValue:s=>{var r;return(r=o.getValue(s))!=null?r:e.options.renderFallbackValue},subRows:a??[],getLeafRows:()=>L1(o.subRows,s=>s.subRows),getParentRow:()=>o.parentId?e.getRow(o.parentId,!0):void 0,getParentRows:()=>{let s=[],r=o;for(;;){let m=r.getParentRow();if(!m)break;s.push(m),r=m}return s.reverse()},getAllCells:H(()=>[e.getAllLeafColumns()],s=>s.map(r=>k1(e,o,r,r.id)),R(e.options,"debugRows","getAllCells")),_getAllCellsByColumnId:H(()=>[o.getAllCells()],s=>s.reduce((r,m)=>(r[m.column.id]=m,r),{}),R(e.options,"debugRows","getAllCellsByColumnId"))};for(let s=0;s<e._features.length;s++){let r=e._features[s];r==null||r.createRow==null||r.createRow(o,e)}return o},Y1={createColumn:(e,t)=>{e._getFacetedRowModel=t.options.getFacetedRowModel&&t.options.getFacetedRowModel(t,e.id),e.getFacetedRowModel=()=>e._getFacetedRowModel?e._getFacetedRowModel():t.getPreFilteredRowModel(),e._getFacetedUniqueValues=t.options.getFacetedUniqueValues&&t.options.getFacetedUniqueValues(t,e.id),e.getFacetedUniqueValues=()=>e._getFacetedUniqueValues?e._getFacetedUniqueValues():new Map,e._getFacetedMinMaxValues=t.options.getFacetedMinMaxValues&&t.options.getFacetedMinMaxValues(t,e.id),e.getFacetedMinMaxValues=()=>{if(e._getFacetedMinMaxValues)return e._getFacetedMinMaxValues()}}},sm=(e,t,n)=>{var l,i;let a=n==null||(l=n.toString())==null?void 0:l.toLowerCase();return!!(!((i=e.getValue(t))==null||(i=i.toString())==null||(i=i.toLowerCase())==null)&&i.includes(a))};sm.autoRemove=e=>Nt(e);var rm=(e,t,n)=>{var l;return!!(!((l=e.getValue(t))==null||(l=l.toString())==null)&&l.includes(n))};rm.autoRemove=e=>Nt(e);var cm=(e,t,n)=>{var l;return((l=e.getValue(t))==null||(l=l.toString())==null?void 0:l.toLowerCase())===n?.toLowerCase()};cm.autoRemove=e=>Nt(e);var fm=(e,t,n)=>{var l;return(l=e.getValue(t))==null?void 0:l.includes(n)};fm.autoRemove=e=>Nt(e);var dm=(e,t,n)=>!n.some(l=>{var i;return!((i=e.getValue(t))!=null&&i.includes(l))});dm.autoRemove=e=>Nt(e)||!(e!=null&&e.length);var pm=(e,t,n)=>n.some(l=>{var i;return(i=e.getValue(t))==null?void 0:i.includes(l)});pm.autoRemove=e=>Nt(e)||!(e!=null&&e.length);var gm=(e,t,n)=>e.getValue(t)===n;gm.autoRemove=e=>Nt(e);var mm=(e,t,n)=>e.getValue(t)==n;mm.autoRemove=e=>Nt(e);var oc=(e,t,n)=>{let[l,i]=n,a=e.getValue(t);return a>=l&&a<=i};oc.resolveFilterValue=e=>{let[t,n]=e,l=typeof t!="number"?parseFloat(t):t,i=typeof n!="number"?parseFloat(n):n,a=t===null||Number.isNaN(l)?-1/0:l,u=n===null||Number.isNaN(i)?1/0:i;if(a>u){let o=a;a=u,u=o}return[a,u]};oc.autoRemove=e=>Nt(e)||Nt(e[0])&&Nt(e[1]);var rn={includesString:sm,includesStringSensitive:rm,equalsString:cm,arrIncludes:fm,arrIncludesAll:dm,arrIncludesSome:pm,equals:gm,weakEquals:mm,inNumberRange:oc};function Nt(e){return e==null||e===""}var Q1={getDefaultColumnDef:()=>({filterFn:"auto"}),getInitialState:e=>({columnFilters:[],...e}),getDefaultOptions:e=>({onColumnFiltersChange:pt("columnFilters",e),filterFromLeafRows:!1,maxLeafRowFilterDepth:100}),createColumn:(e,t)=>{e.getAutoFilterFn=()=>{let n=t.getCoreRowModel().flatRows[0],l=n?.getValue(e.id);return typeof l=="string"?rn.includesString:typeof l=="number"?rn.inNumberRange:typeof l=="boolean"||l!==null&&typeof l=="object"?rn.equals:Array.isArray(l)?rn.arrIncludes:rn.weakEquals},e.getFilterFn=()=>{var n,l;return to(e.columnDef.filterFn)?e.columnDef.filterFn:e.columnDef.filterFn==="auto"?e.getAutoFilterFn():(n=(l=t.options.filterFns)==null?void 0:l[e.columnDef.filterFn])!=null?n:rn[e.columnDef.filterFn]},e.getCanFilter=()=>{var n,l,i;return((n=e.columnDef.enableColumnFilter)!=null?n:!0)&&((l=t.options.enableColumnFilters)!=null?l:!0)&&((i=t.options.enableFilters)!=null?i:!0)&&!!e.accessorFn},e.getIsFiltered=()=>e.getFilterIndex()>-1,e.getFilterValue=()=>{var n;return(n=t.getState().columnFilters)==null||(n=n.find(l=>l.id===e.id))==null?void 0:n.value},e.getFilterIndex=()=>{var n,l;return(n=(l=t.getState().columnFilters)==null?void 0:l.findIndex(i=>i.id===e.id))!=null?n:-1},e.setFilterValue=n=>{t.setColumnFilters(l=>{let i=e.getFilterFn(),a=l?.find(m=>m.id===e.id),u=Yn(n,a?a.value:void 0);if(om(i,u,e)){var o;return(o=l?.filter(m=>m.id!==e.id))!=null?o:[]}let s={id:e.id,value:u};if(a){var r;return(r=l?.map(m=>m.id===e.id?s:m))!=null?r:[]}return l!=null&&l.length?[...l,s]:[s]})}},createRow:(e,t)=>{e.columnFilters={},e.columnFiltersMeta={}},createTable:e=>{e.setColumnFilters=t=>{let n=e.getAllLeafColumns(),l=i=>{var a;return(a=Yn(t,i))==null?void 0:a.filter(u=>{let o=n.find(s=>s.id===u.id);if(o){let s=o.getFilterFn();if(om(s,u.value,o))return!1}return!0})};e.options.onColumnFiltersChange==null||e.options.onColumnFiltersChange(l)},e.resetColumnFilters=t=>{var n,l;e.setColumnFilters(t?[]:(n=(l=e.initialState)==null?void 0:l.columnFilters)!=null?n:[])},e.getPreFilteredRowModel=()=>e.getCoreRowModel(),e.getFilteredRowModel=()=>(!e._getFilteredRowModel&&e.options.getFilteredRowModel&&(e._getFilteredRowModel=e.options.getFilteredRowModel(e)),e.options.manualFiltering||!e._getFilteredRowModel?e.getPreFilteredRowModel():e._getFilteredRowModel())}};function om(e,t,n){return(e&&e.autoRemove?e.autoRemove(t,n):!1)||typeof t>"u"||typeof t=="string"&&!t}var X1=(e,t,n)=>n.reduce((l,i)=>{let a=i.getValue(e);return l+(typeof a=="number"?a:0)},0),$1=(e,t,n)=>{let l;return n.forEach(i=>{let a=i.getValue(e);a!=null&&(l>a||l===void 0&&a>=a)&&(l=a)}),l},Z1=(e,t,n)=>{let l;return n.forEach(i=>{let a=i.getValue(e);a!=null&&(l<a||l===void 0&&a>=a)&&(l=a)}),l},K1=(e,t,n)=>{let l,i;return n.forEach(a=>{let u=a.getValue(e);u!=null&&(l===void 0?u>=u&&(l=i=u):(l>u&&(l=u),i<u&&(i=u)))}),[l,i]},J1=(e,t)=>{let n=0,l=0;if(t.forEach(i=>{let a=i.getValue(e);a!=null&&(a=+a)>=a&&(++n,l+=a)}),n)return l/n},W1=(e,t)=>{if(!t.length)return;let n=t.map(a=>a.getValue(e));if(!V1(n))return;if(n.length===1)return n[0];let l=Math.floor(n.length/2),i=n.sort((a,u)=>a-u);return n.length%2!==0?i[l]:(i[l-1]+i[l])/2},P1=(e,t)=>Array.from(new Set(t.map(n=>n.getValue(e))).values()),I1=(e,t)=>new Set(t.map(n=>n.getValue(e))).size,ev=(e,t)=>t.length,Kr={sum:X1,min:$1,max:Z1,extent:K1,mean:J1,median:W1,unique:P1,uniqueCount:I1,count:ev},tv={getDefaultColumnDef:()=>({aggregatedCell:e=>{var t,n;return(t=(n=e.getValue())==null||n.toString==null?void 0:n.toString())!=null?t:null},aggregationFn:"auto"}),getInitialState:e=>({grouping:[],...e}),getDefaultOptions:e=>({onGroupingChange:pt("grouping",e),groupedColumnMode:"reorder"}),createColumn:(e,t)=>{e.toggleGrouping=()=>{t.setGrouping(n=>n!=null&&n.includes(e.id)?n.filter(l=>l!==e.id):[...n??[],e.id])},e.getCanGroup=()=>{var n,l;return((n=e.columnDef.enableGrouping)!=null?n:!0)&&((l=t.options.enableGrouping)!=null?l:!0)&&(!!e.accessorFn||!!e.columnDef.getGroupingValue)},e.getIsGrouped=()=>{var n;return(n=t.getState().grouping)==null?void 0:n.includes(e.id)},e.getGroupedIndex=()=>{var n;return(n=t.getState().grouping)==null?void 0:n.indexOf(e.id)},e.getToggleGroupingHandler=()=>{let n=e.getCanGroup();return()=>{n&&e.toggleGrouping()}},e.getAutoAggregationFn=()=>{let n=t.getCoreRowModel().flatRows[0],l=n?.getValue(e.id);if(typeof l=="number")return Kr.sum;if(Object.prototype.toString.call(l)==="[object Date]")return Kr.extent},e.getAggregationFn=()=>{var n,l;if(!e)throw new Error;return to(e.columnDef.aggregationFn)?e.columnDef.aggregationFn:e.columnDef.aggregationFn==="auto"?e.getAutoAggregationFn():(n=(l=t.options.aggregationFns)==null?void 0:l[e.columnDef.aggregationFn])!=null?n:Kr[e.columnDef.aggregationFn]}},createTable:e=>{e.setGrouping=t=>e.options.onGroupingChange==null?void 0:e.options.onGroupingChange(t),e.resetGrouping=t=>{var n,l;e.setGrouping(t?[]:(n=(l=e.initialState)==null?void 0:l.grouping)!=null?n:[])},e.getPreGroupedRowModel=()=>e.getFilteredRowModel(),e.getGroupedRowModel=()=>(!e._getGroupedRowModel&&e.options.getGroupedRowModel&&(e._getGroupedRowModel=e.options.getGroupedRowModel(e)),e.options.manualGrouping||!e._getGroupedRowModel?e.getPreGroupedRowModel():e._getGroupedRowModel())},createRow:(e,t)=>{e.getIsGrouped=()=>!!e.groupingColumnId,e.getGroupingValue=n=>{if(e._groupingValuesCache.hasOwnProperty(n))return e._groupingValuesCache[n];let l=t.getColumn(n);return l!=null&&l.columnDef.getGroupingValue?(e._groupingValuesCache[n]=l.columnDef.getGroupingValue(e.original),e._groupingValuesCache[n]):e.getValue(n)},e._groupingValuesCache={}},createCell:(e,t,n,l)=>{e.getIsGrouped=()=>t.getIsGrouped()&&t.id===n.groupingColumnId,e.getIsPlaceholder=()=>!e.getIsGrouped()&&t.getIsGrouped(),e.getIsAggregated=()=>{var i;return!e.getIsGrouped()&&!e.getIsPlaceholder()&&!!((i=n.subRows)!=null&&i.length)}}};function nv(e,t,n){if(!(t!=null&&t.length)||!n)return e;let l=e.filter(a=>!t.includes(a.id));return n==="remove"?l:[...t.map(a=>e.find(u=>u.id===a)).filter(Boolean),...l]}var lv={getInitialState:e=>({columnOrder:[],...e}),getDefaultOptions:e=>({onColumnOrderChange:pt("columnOrder",e)}),createColumn:(e,t)=>{e.getIndex=H(n=>[ma(t,n)],n=>n.findIndex(l=>l.id===e.id),R(t.options,"debugColumns","getIndex")),e.getIsFirstColumn=n=>{var l;return((l=ma(t,n)[0])==null?void 0:l.id)===e.id},e.getIsLastColumn=n=>{var l;let i=ma(t,n);return((l=i[i.length-1])==null?void 0:l.id)===e.id}},createTable:e=>{e.setColumnOrder=t=>e.options.onColumnOrderChange==null?void 0:e.options.onColumnOrderChange(t),e.resetColumnOrder=t=>{var n;e.setColumnOrder(t?[]:(n=e.initialState.columnOrder)!=null?n:[])},e._getOrderColumnsFn=H(()=>[e.getState().columnOrder,e.getState().grouping,e.options.groupedColumnMode],(t,n,l)=>i=>{let a=[];if(!(t!=null&&t.length))a=i;else{let u=[...t],o=[...i];for(;o.length&&u.length;){let s=u.shift(),r=o.findIndex(m=>m.id===s);r>-1&&a.push(o.splice(r,1)[0])}a=[...a,...o]}return nv(a,n,l)},R(e.options,"debugTable","_getOrderColumnsFn"))}},Jr=()=>({left:[],right:[]}),iv={getInitialState:e=>({columnPinning:Jr(),...e}),getDefaultOptions:e=>({onColumnPinningChange:pt("columnPinning",e)}),createColumn:(e,t)=>{e.pin=n=>{let l=e.getLeafColumns().map(i=>i.id).filter(Boolean);t.setColumnPinning(i=>{var a,u;if(n==="right"){var o,s;return{left:((o=i?.left)!=null?o:[]).filter(v=>!(l!=null&&l.includes(v))),right:[...((s=i?.right)!=null?s:[]).filter(v=>!(l!=null&&l.includes(v))),...l]}}if(n==="left"){var r,m;return{left:[...((r=i?.left)!=null?r:[]).filter(v=>!(l!=null&&l.includes(v))),...l],right:((m=i?.right)!=null?m:[]).filter(v=>!(l!=null&&l.includes(v)))}}return{left:((a=i?.left)!=null?a:[]).filter(v=>!(l!=null&&l.includes(v))),right:((u=i?.right)!=null?u:[]).filter(v=>!(l!=null&&l.includes(v)))}})},e.getCanPin=()=>e.getLeafColumns().some(l=>{var i,a,u;return((i=l.columnDef.enablePinning)!=null?i:!0)&&((a=(u=t.options.enableColumnPinning)!=null?u:t.options.enablePinning)!=null?a:!0)}),e.getIsPinned=()=>{let n=e.getLeafColumns().map(o=>o.id),{left:l,right:i}=t.getState().columnPinning,a=n.some(o=>l?.includes(o)),u=n.some(o=>i?.includes(o));return a?"left":u?"right":!1},e.getPinnedIndex=()=>{var n,l;let i=e.getIsPinned();return i?(n=(l=t.getState().columnPinning)==null||(l=l[i])==null?void 0:l.indexOf(e.id))!=null?n:-1:0}},createRow:(e,t)=>{e.getCenterVisibleCells=H(()=>[e._getAllVisibleCells(),t.getState().columnPinning.left,t.getState().columnPinning.right],(n,l,i)=>{let a=[...l??[],...i??[]];return n.filter(u=>!a.includes(u.column.id))},R(t.options,"debugRows","getCenterVisibleCells")),e.getLeftVisibleCells=H(()=>[e._getAllVisibleCells(),t.getState().columnPinning.left],(n,l)=>(l??[]).map(a=>n.find(u=>u.column.id===a)).filter(Boolean).map(a=>({...a,position:"left"})),R(t.options,"debugRows","getLeftVisibleCells")),e.getRightVisibleCells=H(()=>[e._getAllVisibleCells(),t.getState().columnPinning.right],(n,l)=>(l??[]).map(a=>n.find(u=>u.column.id===a)).filter(Boolean).map(a=>({...a,position:"right"})),R(t.options,"debugRows","getRightVisibleCells"))},createTable:e=>{e.setColumnPinning=t=>e.options.onColumnPinningChange==null?void 0:e.options.onColumnPinningChange(t),e.resetColumnPinning=t=>{var n,l;return e.setColumnPinning(t?Jr():(n=(l=e.initialState)==null?void 0:l.columnPinning)!=null?n:Jr())},e.getIsSomeColumnsPinned=t=>{var n;let l=e.getState().columnPinning;if(!t){var i,a;return!!((i=l.left)!=null&&i.length||(a=l.right)!=null&&a.length)}return!!((n=l[t])!=null&&n.length)},e.getLeftLeafColumns=H(()=>[e.getAllLeafColumns(),e.getState().columnPinning.left],(t,n)=>(n??[]).map(l=>t.find(i=>i.id===l)).filter(Boolean),R(e.options,"debugColumns","getLeftLeafColumns")),e.getRightLeafColumns=H(()=>[e.getAllLeafColumns(),e.getState().columnPinning.right],(t,n)=>(n??[]).map(l=>t.find(i=>i.id===l)).filter(Boolean),R(e.options,"debugColumns","getRightLeafColumns")),e.getCenterLeafColumns=H(()=>[e.getAllLeafColumns(),e.getState().columnPinning.left,e.getState().columnPinning.right],(t,n,l)=>{let i=[...n??[],...l??[]];return t.filter(a=>!i.includes(a.id))},R(e.options,"debugColumns","getCenterLeafColumns"))}};function av(e){return e||(typeof document<"u"?document:null)}var Iu={size:150,minSize:20,maxSize:Number.MAX_SAFE_INTEGER},Wr=()=>({startOffset:null,startSize:null,deltaOffset:null,deltaPercentage:null,isResizingColumn:!1,columnSizingStart:[]}),uv={getDefaultColumnDef:()=>Iu,getInitialState:e=>({columnSizing:{},columnSizingInfo:Wr(),...e}),getDefaultOptions:e=>({columnResizeMode:"onEnd",columnResizeDirection:"ltr",onColumnSizingChange:pt("columnSizing",e),onColumnSizingInfoChange:pt("columnSizingInfo",e)}),createColumn:(e,t)=>{e.getSize=()=>{var n,l,i;let a=t.getState().columnSizing[e.id];return Math.min(Math.max((n=e.columnDef.minSize)!=null?n:Iu.minSize,(l=a??e.columnDef.size)!=null?l:Iu.size),(i=e.columnDef.maxSize)!=null?i:Iu.maxSize)},e.getStart=H(n=>[n,ma(t,n),t.getState().columnSizing],(n,l)=>l.slice(0,e.getIndex(n)).reduce((i,a)=>i+a.getSize(),0),R(t.options,"debugColumns","getStart")),e.getAfter=H(n=>[n,ma(t,n),t.getState().columnSizing],(n,l)=>l.slice(e.getIndex(n)+1).reduce((i,a)=>i+a.getSize(),0),R(t.options,"debugColumns","getAfter")),e.resetSize=()=>{t.setColumnSizing(n=>{let{[e.id]:l,...i}=n;return i})},e.getCanResize=()=>{var n,l;return((n=e.columnDef.enableResizing)!=null?n:!0)&&((l=t.options.enableColumnResizing)!=null?l:!0)},e.getIsResizing=()=>t.getState().columnSizingInfo.isResizingColumn===e.id},createHeader:(e,t)=>{e.getSize=()=>{let n=0,l=i=>{if(i.subHeaders.length)i.subHeaders.forEach(l);else{var a;n+=(a=i.column.getSize())!=null?a:0}};return l(e),n},e.getStart=()=>{if(e.index>0){let n=e.headerGroup.headers[e.index-1];return n.getStart()+n.getSize()}return 0},e.getResizeHandler=n=>{let l=t.getColumn(e.column.id),i=l?.getCanResize();return a=>{if(!l||!i||(a.persist==null||a.persist(),Pr(a)&&a.touches&&a.touches.length>1))return;let u=e.getSize(),o=e?e.getLeafHeaders().map(p=>[p.column.id,p.column.getSize()]):[[l.id,l.getSize()]],s=Pr(a)?Math.round(a.touches[0].clientX):a.clientX,r={},m=(p,f)=>{typeof f=="number"&&(t.setColumnSizingInfo(h=>{var b,z;let _=t.options.columnResizeDirection==="rtl"?-1:1,E=(f-((b=h?.startOffset)!=null?b:0))*_,A=Math.max(E/((z=h?.startSize)!=null?z:0),-.999999);return h.columnSizingStart.forEach(F=>{let[N,Q]=F;r[N]=Math.round(Math.max(Q+Q*A,0)*100)/100}),{...h,deltaOffset:E,deltaPercentage:A}}),(t.options.columnResizeMode==="onChange"||p==="end")&&t.setColumnSizing(h=>({...h,...r})))},v=p=>m("move",p),d=p=>{m("end",p),t.setColumnSizingInfo(f=>({...f,isResizingColumn:!1,startOffset:null,startSize:null,deltaOffset:null,deltaPercentage:null,columnSizingStart:[]}))},c=av(n),S={moveHandler:p=>v(p.clientX),upHandler:p=>{c?.removeEventListener("mousemove",S.moveHandler),c?.removeEventListener("mouseup",S.upHandler),d(p.clientX)}},x={moveHandler:p=>(p.cancelable&&(p.preventDefault(),p.stopPropagation()),v(p.touches[0].clientX),!1),upHandler:p=>{var f;c?.removeEventListener("touchmove",x.moveHandler),c?.removeEventListener("touchend",x.upHandler),p.cancelable&&(p.preventDefault(),p.stopPropagation()),d((f=p.touches[0])==null?void 0:f.clientX)}},w=ov()?{passive:!1}:!1;Pr(a)?(c?.addEventListener("touchmove",x.moveHandler,w),c?.addEventListener("touchend",x.upHandler,w)):(c?.addEventListener("mousemove",S.moveHandler,w),c?.addEventListener("mouseup",S.upHandler,w)),t.setColumnSizingInfo(p=>({...p,startOffset:s,startSize:u,deltaOffset:0,deltaPercentage:0,columnSizingStart:o,isResizingColumn:l.id}))}}},createTable:e=>{e.setColumnSizing=t=>e.options.onColumnSizingChange==null?void 0:e.options.onColumnSizingChange(t),e.setColumnSizingInfo=t=>e.options.onColumnSizingInfoChange==null?void 0:e.options.onColumnSizingInfoChange(t),e.resetColumnSizing=t=>{var n;e.setColumnSizing(t?{}:(n=e.initialState.columnSizing)!=null?n:{})},e.resetHeaderSizeInfo=t=>{var n;e.setColumnSizingInfo(t?Wr():(n=e.initialState.columnSizingInfo)!=null?n:Wr())},e.getTotalSize=()=>{var t,n;return(t=(n=e.getHeaderGroups()[0])==null?void 0:n.headers.reduce((l,i)=>l+i.getSize(),0))!=null?t:0},e.getLeftTotalSize=()=>{var t,n;return(t=(n=e.getLeftHeaderGroups()[0])==null?void 0:n.headers.reduce((l,i)=>l+i.getSize(),0))!=null?t:0},e.getCenterTotalSize=()=>{var t,n;return(t=(n=e.getCenterHeaderGroups()[0])==null?void 0:n.headers.reduce((l,i)=>l+i.getSize(),0))!=null?t:0},e.getRightTotalSize=()=>{var t,n;return(t=(n=e.getRightHeaderGroups()[0])==null?void 0:n.headers.reduce((l,i)=>l+i.getSize(),0))!=null?t:0}}},eo=null;function ov(){if(typeof eo=="boolean")return eo;let e=!1;try{let t={get passive(){return e=!0,!1}},n=()=>{};window.addEventListener("test",n,t),window.removeEventListener("test",n)}catch{e=!1}return eo=e,eo}function Pr(e){return e.type==="touchstart"}var sv={getInitialState:e=>({columnVisibility:{},...e}),getDefaultOptions:e=>({onColumnVisibilityChange:pt("columnVisibility",e)}),createColumn:(e,t)=>{e.toggleVisibility=n=>{e.getCanHide()&&t.setColumnVisibility(l=>({...l,[e.id]:n??!e.getIsVisible()}))},e.getIsVisible=()=>{var n,l;let i=e.columns;return(n=i.length?i.some(a=>a.getIsVisible()):(l=t.getState().columnVisibility)==null?void 0:l[e.id])!=null?n:!0},e.getCanHide=()=>{var n,l;return((n=e.columnDef.enableHiding)!=null?n:!0)&&((l=t.options.enableHiding)!=null?l:!0)},e.getToggleVisibilityHandler=()=>n=>{e.toggleVisibility==null||e.toggleVisibility(n.target.checked)}},createRow:(e,t)=>{e._getAllVisibleCells=H(()=>[e.getAllCells(),t.getState().columnVisibility],n=>n.filter(l=>l.column.getIsVisible()),R(t.options,"debugRows","_getAllVisibleCells")),e.getVisibleCells=H(()=>[e.getLeftVisibleCells(),e.getCenterVisibleCells(),e.getRightVisibleCells()],(n,l,i)=>[...n,...l,...i],R(t.options,"debugRows","getVisibleCells"))},createTable:e=>{let t=(n,l)=>H(()=>[l(),l().filter(i=>i.getIsVisible()).map(i=>i.id).join("_")],i=>i.filter(a=>a.getIsVisible==null?void 0:a.getIsVisible()),R(e.options,"debugColumns",n));e.getVisibleFlatColumns=t("getVisibleFlatColumns",()=>e.getAllFlatColumns()),e.getVisibleLeafColumns=t("getVisibleLeafColumns",()=>e.getAllLeafColumns()),e.getLeftVisibleLeafColumns=t("getLeftVisibleLeafColumns",()=>e.getLeftLeafColumns()),e.getRightVisibleLeafColumns=t("getRightVisibleLeafColumns",()=>e.getRightLeafColumns()),e.getCenterVisibleLeafColumns=t("getCenterVisibleLeafColumns",()=>e.getCenterLeafColumns()),e.setColumnVisibility=n=>e.options.onColumnVisibilityChange==null?void 0:e.options.onColumnVisibilityChange(n),e.resetColumnVisibility=n=>{var l;e.setColumnVisibility(n?{}:(l=e.initialState.columnVisibility)!=null?l:{})},e.toggleAllColumnsVisible=n=>{var l;n=(l=n)!=null?l:!e.getIsAllColumnsVisible(),e.setColumnVisibility(e.getAllLeafColumns().reduce((i,a)=>({...i,[a.id]:n||!(a.getCanHide!=null&&a.getCanHide())}),{}))},e.getIsAllColumnsVisible=()=>!e.getAllLeafColumns().some(n=>!(n.getIsVisible!=null&&n.getIsVisible())),e.getIsSomeColumnsVisible=()=>e.getAllLeafColumns().some(n=>n.getIsVisible==null?void 0:n.getIsVisible()),e.getToggleAllColumnsVisibilityHandler=()=>n=>{var l;e.toggleAllColumnsVisible((l=n.target)==null?void 0:l.checked)}}};function ma(e,t){return t?t==="center"?e.getCenterVisibleLeafColumns():t==="left"?e.getLeftVisibleLeafColumns():e.getRightVisibleLeafColumns():e.getVisibleLeafColumns()}var rv={createTable:e=>{e._getGlobalFacetedRowModel=e.options.getFacetedRowModel&&e.options.getFacetedRowModel(e,"__global__"),e.getGlobalFacetedRowModel=()=>e.options.manualFiltering||!e._getGlobalFacetedRowModel?e.getPreFilteredRowModel():e._getGlobalFacetedRowModel(),e._getGlobalFacetedUniqueValues=e.options.getFacetedUniqueValues&&e.options.getFacetedUniqueValues(e,"__global__"),e.getGlobalFacetedUniqueValues=()=>e._getGlobalFacetedUniqueValues?e._getGlobalFacetedUniqueValues():new Map,e._getGlobalFacetedMinMaxValues=e.options.getFacetedMinMaxValues&&e.options.getFacetedMinMaxValues(e,"__global__"),e.getGlobalFacetedMinMaxValues=()=>{if(e._getGlobalFacetedMinMaxValues)return e._getGlobalFacetedMinMaxValues()}}},cv={getInitialState:e=>({globalFilter:void 0,...e}),getDefaultOptions:e=>({onGlobalFilterChange:pt("globalFilter",e),globalFilterFn:"auto",getColumnCanGlobalFilter:t=>{var n;let l=(n=e.getCoreRowModel().flatRows[0])==null||(n=n._getAllCellsByColumnId()[t.id])==null?void 0:n.getValue();return typeof l=="string"||typeof l=="number"}}),createColumn:(e,t)=>{e.getCanGlobalFilter=()=>{var n,l,i,a;return((n=e.columnDef.enableGlobalFilter)!=null?n:!0)&&((l=t.options.enableGlobalFilter)!=null?l:!0)&&((i=t.options.enableFilters)!=null?i:!0)&&((a=t.options.getColumnCanGlobalFilter==null?void 0:t.options.getColumnCanGlobalFilter(e))!=null?a:!0)&&!!e.accessorFn}},createTable:e=>{e.getGlobalAutoFilterFn=()=>rn.includesString,e.getGlobalFilterFn=()=>{var t,n;let{globalFilterFn:l}=e.options;return to(l)?l:l==="auto"?e.getGlobalAutoFilterFn():(t=(n=e.options.filterFns)==null?void 0:n[l])!=null?t:rn[l]},e.setGlobalFilter=t=>{e.options.onGlobalFilterChange==null||e.options.onGlobalFilterChange(t)},e.resetGlobalFilter=t=>{e.setGlobalFilter(t?void 0:e.initialState.globalFilter)}}},fv={getInitialState:e=>({expanded:{},...e}),getDefaultOptions:e=>({onExpandedChange:pt("expanded",e),paginateExpandedRows:!0}),createTable:e=>{let t=!1,n=!1;e._autoResetExpanded=()=>{var l,i;if(!t){e._queue(()=>{t=!0});return}if((l=(i=e.options.autoResetAll)!=null?i:e.options.autoResetExpanded)!=null?l:!e.options.manualExpanding){if(n)return;n=!0,e._queue(()=>{e.resetExpanded(),n=!1})}},e.setExpanded=l=>e.options.onExpandedChange==null?void 0:e.options.onExpandedChange(l),e.toggleAllRowsExpanded=l=>{l??!e.getIsAllRowsExpanded()?e.setExpanded(!0):e.setExpanded({})},e.resetExpanded=l=>{var i,a;e.setExpanded(l?{}:(i=(a=e.initialState)==null?void 0:a.expanded)!=null?i:{})},e.getCanSomeRowsExpand=()=>e.getPrePaginationRowModel().flatRows.some(l=>l.getCanExpand()),e.getToggleAllRowsExpandedHandler=()=>l=>{l.persist==null||l.persist(),e.toggleAllRowsExpanded()},e.getIsSomeRowsExpanded=()=>{let l=e.getState().expanded;return l===!0||Object.values(l).some(Boolean)},e.getIsAllRowsExpanded=()=>{let l=e.getState().expanded;return typeof l=="boolean"?l===!0:!(!Object.keys(l).length||e.getRowModel().flatRows.some(i=>!i.getIsExpanded()))},e.getExpandedDepth=()=>{let l=0;return(e.getState().expanded===!0?Object.keys(e.getRowModel().rowsById):Object.keys(e.getState().expanded)).forEach(a=>{let u=a.split(".");l=Math.max(l,u.length)}),l},e.getPreExpandedRowModel=()=>e.getSortedRowModel(),e.getExpandedRowModel=()=>(!e._getExpandedRowModel&&e.options.getExpandedRowModel&&(e._getExpandedRowModel=e.options.getExpandedRowModel(e)),e.options.manualExpanding||!e._getExpandedRowModel?e.getPreExpandedRowModel():e._getExpandedRowModel())},createRow:(e,t)=>{e.toggleExpanded=n=>{t.setExpanded(l=>{var i;let a=l===!0?!0:!!(l!=null&&l[e.id]),u={};if(l===!0?Object.keys(t.getRowModel().rowsById).forEach(o=>{u[o]=!0}):u=l,n=(i=n)!=null?i:!a,!a&&n)return{...u,[e.id]:!0};if(a&&!n){let{[e.id]:o,...s}=u;return s}return l})},e.getIsExpanded=()=>{var n;let l=t.getState().expanded;return!!((n=t.options.getIsRowExpanded==null?void 0:t.options.getIsRowExpanded(e))!=null?n:l===!0||l?.[e.id])},e.getCanExpand=()=>{var n,l,i;return(n=t.options.getRowCanExpand==null?void 0:t.options.getRowCanExpand(e))!=null?n:((l=t.options.enableExpanding)!=null?l:!0)&&!!((i=e.subRows)!=null&&i.length)},e.getIsAllParentsExpanded=()=>{let n=!0,l=e;for(;n&&l.parentId;)l=t.getRow(l.parentId,!0),n=l.getIsExpanded();return n},e.getToggleExpandedHandler=()=>{let n=e.getCanExpand();return()=>{n&&e.toggleExpanded()}}}},nc=0,lc=10,Ir=()=>({pageIndex:nc,pageSize:lc}),dv={getInitialState:e=>({...e,pagination:{...Ir(),...e?.pagination}}),getDefaultOptions:e=>({onPaginationChange:pt("pagination",e)}),createTable:e=>{let t=!1,n=!1;e._autoResetPageIndex=()=>{var l,i;if(!t){e._queue(()=>{t=!0});return}if((l=(i=e.options.autoResetAll)!=null?i:e.options.autoResetPageIndex)!=null?l:!e.options.manualPagination){if(n)return;n=!0,e._queue(()=>{e.resetPageIndex(),n=!1})}},e.setPagination=l=>{let i=a=>Yn(l,a);return e.options.onPaginationChange==null?void 0:e.options.onPaginationChange(i)},e.resetPagination=l=>{var i;e.setPagination(l?Ir():(i=e.initialState.pagination)!=null?i:Ir())},e.setPageIndex=l=>{e.setPagination(i=>{let a=Yn(l,i.pageIndex),u=typeof e.options.pageCount>"u"||e.options.pageCount===-1?Number.MAX_SAFE_INTEGER:e.options.pageCount-1;return a=Math.max(0,Math.min(a,u)),{...i,pageIndex:a}})},e.resetPageIndex=l=>{var i,a;e.setPageIndex(l?nc:(i=(a=e.initialState)==null||(a=a.pagination)==null?void 0:a.pageIndex)!=null?i:nc)},e.resetPageSize=l=>{var i,a;e.setPageSize(l?lc:(i=(a=e.initialState)==null||(a=a.pagination)==null?void 0:a.pageSize)!=null?i:lc)},e.setPageSize=l=>{e.setPagination(i=>{let a=Math.max(1,Yn(l,i.pageSize)),u=i.pageSize*i.pageIndex,o=Math.floor(u/a);return{...i,pageIndex:o,pageSize:a}})},e.setPageCount=l=>e.setPagination(i=>{var a;let u=Yn(l,(a=e.options.pageCount)!=null?a:-1);return typeof u=="number"&&(u=Math.max(-1,u)),{...i,pageCount:u}}),e.getPageOptions=H(()=>[e.getPageCount()],l=>{let i=[];return l&&l>0&&(i=[...new Array(l)].fill(null).map((a,u)=>u)),i},R(e.options,"debugTable","getPageOptions")),e.getCanPreviousPage=()=>e.getState().pagination.pageIndex>0,e.getCanNextPage=()=>{let{pageIndex:l}=e.getState().pagination,i=e.getPageCount();return i===-1?!0:i===0?!1:l<i-1},e.previousPage=()=>e.setPageIndex(l=>l-1),e.nextPage=()=>e.setPageIndex(l=>l+1),e.firstPage=()=>e.setPageIndex(0),e.lastPage=()=>e.setPageIndex(e.getPageCount()-1),e.getPrePaginationRowModel=()=>e.getExpandedRowModel(),e.getPaginationRowModel=()=>(!e._getPaginationRowModel&&e.options.getPaginationRowModel&&(e._getPaginationRowModel=e.options.getPaginationRowModel(e)),e.options.manualPagination||!e._getPaginationRowModel?e.getPrePaginationRowModel():e._getPaginationRowModel()),e.getPageCount=()=>{var l;return(l=e.options.pageCount)!=null?l:Math.ceil(e.getRowCount()/e.getState().pagination.pageSize)},e.getRowCount=()=>{var l;return(l=e.options.rowCount)!=null?l:e.getPrePaginationRowModel().rows.length}}},ec=()=>({top:[],bottom:[]}),pv={getInitialState:e=>({rowPinning:ec(),...e}),getDefaultOptions:e=>({onRowPinningChange:pt("rowPinning",e)}),createRow:(e,t)=>{e.pin=(n,l,i)=>{let a=l?e.getLeafRows().map(s=>{let{id:r}=s;return r}):[],u=i?e.getParentRows().map(s=>{let{id:r}=s;return r}):[],o=new Set([...u,e.id,...a]);t.setRowPinning(s=>{var r,m;if(n==="bottom"){var v,d;return{top:((v=s?.top)!=null?v:[]).filter(x=>!(o!=null&&o.has(x))),bottom:[...((d=s?.bottom)!=null?d:[]).filter(x=>!(o!=null&&o.has(x))),...Array.from(o)]}}if(n==="top"){var c,S;return{top:[...((c=s?.top)!=null?c:[]).filter(x=>!(o!=null&&o.has(x))),...Array.from(o)],bottom:((S=s?.bottom)!=null?S:[]).filter(x=>!(o!=null&&o.has(x)))}}return{top:((r=s?.top)!=null?r:[]).filter(x=>!(o!=null&&o.has(x))),bottom:((m=s?.bottom)!=null?m:[]).filter(x=>!(o!=null&&o.has(x)))}})},e.getCanPin=()=>{var n;let{enableRowPinning:l,enablePinning:i}=t.options;return typeof l=="function"?l(e):(n=l??i)!=null?n:!0},e.getIsPinned=()=>{let n=[e.id],{top:l,bottom:i}=t.getState().rowPinning,a=n.some(o=>l?.includes(o)),u=n.some(o=>i?.includes(o));return a?"top":u?"bottom":!1},e.getPinnedIndex=()=>{var n,l;let i=e.getIsPinned();if(!i)return-1;let a=(n=i==="top"?t.getTopRows():t.getBottomRows())==null?void 0:n.map(u=>{let{id:o}=u;return o});return(l=a?.indexOf(e.id))!=null?l:-1}},createTable:e=>{e.setRowPinning=t=>e.options.onRowPinningChange==null?void 0:e.options.onRowPinningChange(t),e.resetRowPinning=t=>{var n,l;return e.setRowPinning(t?ec():(n=(l=e.initialState)==null?void 0:l.rowPinning)!=null?n:ec())},e.getIsSomeRowsPinned=t=>{var n;let l=e.getState().rowPinning;if(!t){var i,a;return!!((i=l.top)!=null&&i.length||(a=l.bottom)!=null&&a.length)}return!!((n=l[t])!=null&&n.length)},e._getPinnedRows=(t,n,l)=>{var i;return((i=e.options.keepPinnedRows)==null||i?(n??[]).map(u=>{let o=e.getRow(u,!0);return o.getIsAllParentsExpanded()?o:null}):(n??[]).map(u=>t.find(o=>o.id===u))).filter(Boolean).map(u=>({...u,position:l}))},e.getTopRows=H(()=>[e.getRowModel().rows,e.getState().rowPinning.top],(t,n)=>e._getPinnedRows(t,n,"top"),R(e.options,"debugRows","getTopRows")),e.getBottomRows=H(()=>[e.getRowModel().rows,e.getState().rowPinning.bottom],(t,n)=>e._getPinnedRows(t,n,"bottom"),R(e.options,"debugRows","getBottomRows")),e.getCenterRows=H(()=>[e.getRowModel().rows,e.getState().rowPinning.top,e.getState().rowPinning.bottom],(t,n,l)=>{let i=new Set([...n??[],...l??[]]);return t.filter(a=>!i.has(a.id))},R(e.options,"debugRows","getCenterRows"))}},gv={getInitialState:e=>({rowSelection:{},...e}),getDefaultOptions:e=>({onRowSelectionChange:pt("rowSelection",e),enableRowSelection:!0,enableMultiRowSelection:!0,enableSubRowSelection:!0}),createTable:e=>{e.setRowSelection=t=>e.options.onRowSelectionChange==null?void 0:e.options.onRowSelectionChange(t),e.resetRowSelection=t=>{var n;return e.setRowSelection(t?{}:(n=e.initialState.rowSelection)!=null?n:{})},e.toggleAllRowsSelected=t=>{e.setRowSelection(n=>{t=typeof t<"u"?t:!e.getIsAllRowsSelected();let l={...n},i=e.getPreGroupedRowModel().flatRows;return t?i.forEach(a=>{a.getCanSelect()&&(l[a.id]=!0)}):i.forEach(a=>{delete l[a.id]}),l})},e.toggleAllPageRowsSelected=t=>e.setRowSelection(n=>{let l=typeof t<"u"?t:!e.getIsAllPageRowsSelected(),i={...n};return e.getRowModel().rows.forEach(a=>{ic(i,a.id,l,!0,e)}),i}),e.getPreSelectedRowModel=()=>e.getCoreRowModel(),e.getSelectedRowModel=H(()=>[e.getState().rowSelection,e.getCoreRowModel()],(t,n)=>Object.keys(t).length?tc(e,n):{rows:[],flatRows:[],rowsById:{}},R(e.options,"debugTable","getSelectedRowModel")),e.getFilteredSelectedRowModel=H(()=>[e.getState().rowSelection,e.getFilteredRowModel()],(t,n)=>Object.keys(t).length?tc(e,n):{rows:[],flatRows:[],rowsById:{}},R(e.options,"debugTable","getFilteredSelectedRowModel")),e.getGroupedSelectedRowModel=H(()=>[e.getState().rowSelection,e.getSortedRowModel()],(t,n)=>Object.keys(t).length?tc(e,n):{rows:[],flatRows:[],rowsById:{}},R(e.options,"debugTable","getGroupedSelectedRowModel")),e.getIsAllRowsSelected=()=>{let t=e.getFilteredRowModel().flatRows,{rowSelection:n}=e.getState(),l=!!(t.length&&Object.keys(n).length);return l&&t.some(i=>i.getCanSelect()&&!n[i.id])&&(l=!1),l},e.getIsAllPageRowsSelected=()=>{let t=e.getPaginationRowModel().flatRows.filter(i=>i.getCanSelect()),{rowSelection:n}=e.getState(),l=!!t.length;return l&&t.some(i=>!n[i.id])&&(l=!1),l},e.getIsSomeRowsSelected=()=>{var t;let n=Object.keys((t=e.getState().rowSelection)!=null?t:{}).length;return n>0&&n<e.getFilteredRowModel().flatRows.length},e.getIsSomePageRowsSelected=()=>{let t=e.getPaginationRowModel().flatRows;return e.getIsAllPageRowsSelected()?!1:t.filter(n=>n.getCanSelect()).some(n=>n.getIsSelected()||n.getIsSomeSelected())},e.getToggleAllRowsSelectedHandler=()=>t=>{e.toggleAllRowsSelected(t.target.checked)},e.getToggleAllPageRowsSelectedHandler=()=>t=>{e.toggleAllPageRowsSelected(t.target.checked)}},createRow:(e,t)=>{e.toggleSelected=(n,l)=>{let i=e.getIsSelected();t.setRowSelection(a=>{var u;if(n=typeof n<"u"?n:!i,e.getCanSelect()&&i===n)return a;let o={...a};return ic(o,e.id,n,(u=l?.selectChildren)!=null?u:!0,t),o})},e.getIsSelected=()=>{let{rowSelection:n}=t.getState();return sc(e,n)},e.getIsSomeSelected=()=>{let{rowSelection:n}=t.getState();return ac(e,n)==="some"},e.getIsAllSubRowsSelected=()=>{let{rowSelection:n}=t.getState();return ac(e,n)==="all"},e.getCanSelect=()=>{var n;return typeof t.options.enableRowSelection=="function"?t.options.enableRowSelection(e):(n=t.options.enableRowSelection)!=null?n:!0},e.getCanSelectSubRows=()=>{var n;return typeof t.options.enableSubRowSelection=="function"?t.options.enableSubRowSelection(e):(n=t.options.enableSubRowSelection)!=null?n:!0},e.getCanMultiSelect=()=>{var n;return typeof t.options.enableMultiRowSelection=="function"?t.options.enableMultiRowSelection(e):(n=t.options.enableMultiRowSelection)!=null?n:!0},e.getToggleSelectedHandler=()=>{let n=e.getCanSelect();return l=>{var i;n&&e.toggleSelected((i=l.target)==null?void 0:i.checked)}}}},ic=(e,t,n,l,i)=>{var a;let u=i.getRow(t,!0);n?(u.getCanMultiSelect()||Object.keys(e).forEach(o=>delete e[o]),u.getCanSelect()&&(e[t]=!0)):delete e[t],l&&(a=u.subRows)!=null&&a.length&&u.getCanSelectSubRows()&&u.subRows.forEach(o=>ic(e,o.id,n,l,i))};function tc(e,t){let n=e.getState().rowSelection,l=[],i={},a=function(u,o){return u.map(s=>{var r;let m=sc(s,n);if(m&&(l.push(s),i[s.id]=s),(r=s.subRows)!=null&&r.length&&(s={...s,subRows:a(s.subRows)}),m)return s}).filter(Boolean)};return{rows:a(t.rows),flatRows:l,rowsById:i}}function sc(e,t){var n;return(n=t[e.id])!=null?n:!1}function ac(e,t,n){var l;if(!((l=e.subRows)!=null&&l.length))return!1;let i=!0,a=!1;return e.subRows.forEach(u=>{if(!(a&&!i)&&(u.getCanSelect()&&(sc(u,t)?a=!0:i=!1),u.subRows&&u.subRows.length)){let o=ac(u,t);o==="all"?a=!0:(o==="some"&&(a=!0),i=!1)}}),i?"all":a?"some":!1}var uc=/([0-9]+)/gm,mv=(e,t,n)=>hm(Qn(e.getValue(n)).toLowerCase(),Qn(t.getValue(n)).toLowerCase()),hv=(e,t,n)=>hm(Qn(e.getValue(n)),Qn(t.getValue(n))),vv=(e,t,n)=>rc(Qn(e.getValue(n)).toLowerCase(),Qn(t.getValue(n)).toLowerCase()),yv=(e,t,n)=>rc(Qn(e.getValue(n)),Qn(t.getValue(n))),bv=(e,t,n)=>{let l=e.getValue(n),i=t.getValue(n);return l>i?1:l<i?-1:0},Sv=(e,t,n)=>rc(e.getValue(n),t.getValue(n));function rc(e,t){return e===t?0:e>t?1:-1}function Qn(e){return typeof e=="number"?isNaN(e)||e===1/0||e===-1/0?"":String(e):typeof e=="string"?e:""}function hm(e,t){let n=e.split(uc).filter(Boolean),l=t.split(uc).filter(Boolean);for(;n.length&&l.length;){let i=n.shift(),a=l.shift(),u=parseInt(i,10),o=parseInt(a,10),s=[u,o].sort();if(isNaN(s[0])){if(i>a)return 1;if(a>i)return-1;continue}if(isNaN(s[1]))return isNaN(u)?-1:1;if(u>o)return 1;if(o>u)return-1}return n.length-l.length}var ga={alphanumeric:mv,alphanumericCaseSensitive:hv,text:vv,textCaseSensitive:yv,datetime:bv,basic:Sv},xv={getInitialState:e=>({sorting:[],...e}),getDefaultColumnDef:()=>({sortingFn:"auto",sortUndefined:1}),getDefaultOptions:e=>({onSortingChange:pt("sorting",e),isMultiSortEvent:t=>t.shiftKey}),createColumn:(e,t)=>{e.getAutoSortingFn=()=>{let n=t.getFilteredRowModel().flatRows.slice(10),l=!1;for(let i of n){let a=i?.getValue(e.id);if(Object.prototype.toString.call(a)==="[object Date]")return ga.datetime;if(typeof a=="string"&&(l=!0,a.split(uc).length>1))return ga.alphanumeric}return l?ga.text:ga.basic},e.getAutoSortDir=()=>{let n=t.getFilteredRowModel().flatRows[0];return typeof n?.getValue(e.id)=="string"?"asc":"desc"},e.getSortingFn=()=>{var n,l;if(!e)throw new Error;return to(e.columnDef.sortingFn)?e.columnDef.sortingFn:e.columnDef.sortingFn==="auto"?e.getAutoSortingFn():(n=(l=t.options.sortingFns)==null?void 0:l[e.columnDef.sortingFn])!=null?n:ga[e.columnDef.sortingFn]},e.toggleSorting=(n,l)=>{let i=e.getNextSortingOrder(),a=typeof n<"u"&&n!==null;t.setSorting(u=>{let o=u?.find(c=>c.id===e.id),s=u?.findIndex(c=>c.id===e.id),r=[],m,v=a?n:i==="desc";if(u!=null&&u.length&&e.getCanMultiSort()&&l?o?m="toggle":m="add":u!=null&&u.length&&s!==u.length-1?m="replace":o?m="toggle":m="replace",m==="toggle"&&(a||i||(m="remove")),m==="add"){var d;r=[...u,{id:e.id,desc:v}],r.splice(0,r.length-((d=t.options.maxMultiSortColCount)!=null?d:Number.MAX_SAFE_INTEGER))}else m==="toggle"?r=u.map(c=>c.id===e.id?{...c,desc:v}:c):m==="remove"?r=u.filter(c=>c.id!==e.id):r=[{id:e.id,desc:v}];return r})},e.getFirstSortDir=()=>{var n,l;return((n=(l=e.columnDef.sortDescFirst)!=null?l:t.options.sortDescFirst)!=null?n:e.getAutoSortDir()==="desc")?"desc":"asc"},e.getNextSortingOrder=n=>{var l,i;let a=e.getFirstSortDir(),u=e.getIsSorted();return u?u!==a&&((l=t.options.enableSortingRemoval)==null||l)&&(!(n&&(i=t.options.enableMultiRemove)!=null)||i)?!1:u==="desc"?"asc":"desc":a},e.getCanSort=()=>{var n,l;return((n=e.columnDef.enableSorting)!=null?n:!0)&&((l=t.options.enableSorting)!=null?l:!0)&&!!e.accessorFn},e.getCanMultiSort=()=>{var n,l;return(n=(l=e.columnDef.enableMultiSort)!=null?l:t.options.enableMultiSort)!=null?n:!!e.accessorFn},e.getIsSorted=()=>{var n;let l=(n=t.getState().sorting)==null?void 0:n.find(i=>i.id===e.id);return l?l.desc?"desc":"asc":!1},e.getSortIndex=()=>{var n,l;return(n=(l=t.getState().sorting)==null?void 0:l.findIndex(i=>i.id===e.id))!=null?n:-1},e.clearSorting=()=>{t.setSorting(n=>n!=null&&n.length?n.filter(l=>l.id!==e.id):[])},e.getToggleSortingHandler=()=>{let n=e.getCanSort();return l=>{n&&(l.persist==null||l.persist(),e.toggleSorting==null||e.toggleSorting(void 0,e.getCanMultiSort()?t.options.isMultiSortEvent==null?void 0:t.options.isMultiSortEvent(l):!1))}}},createTable:e=>{e.setSorting=t=>e.options.onSortingChange==null?void 0:e.options.onSortingChange(t),e.resetSorting=t=>{var n,l;e.setSorting(t?[]:(n=(l=e.initialState)==null?void 0:l.sorting)!=null?n:[])},e.getPreSortedRowModel=()=>e.getGroupedRowModel(),e.getSortedRowModel=()=>(!e._getSortedRowModel&&e.options.getSortedRowModel&&(e._getSortedRowModel=e.options.getSortedRowModel(e)),e.options.manualSorting||!e._getSortedRowModel?e.getPreSortedRowModel():e._getSortedRowModel())}},Cv=[q1,sv,lv,iv,Y1,Q1,rv,cv,xv,tv,fv,dv,pv,gv,uv];function vm(e){var t,n;let l=[...Cv,...(t=e._features)!=null?t:[]],i={_features:l},a=i._features.reduce((d,c)=>Object.assign(d,c.getDefaultOptions==null?void 0:c.getDefaultOptions(i)),{}),u=d=>i.options.mergeOptions?i.options.mergeOptions(a,d):{...a,...d},s={...{},...(n=e.initialState)!=null?n:{}};i._features.forEach(d=>{var c;s=(c=d.getInitialState==null?void 0:d.getInitialState(s))!=null?c:s});let r=[],m=!1,v={_features:l,options:{...a,...e},initialState:s,_queue:d=>{r.push(d),m||(m=!0,Promise.resolve().then(()=>{for(;r.length;)r.shift()();m=!1}).catch(c=>setTimeout(()=>{throw c})))},reset:()=>{i.setState(i.initialState)},setOptions:d=>{let c=Yn(d,i.options);i.options=u(c)},getState:()=>i.options.state,setState:d=>{i.options.onStateChange==null||i.options.onStateChange(d)},_getRowId:(d,c,S)=>{var x;return(x=i.options.getRowId==null?void 0:i.options.getRowId(d,c,S))!=null?x:`${S?[S.id,c].join("."):c}`},getCoreRowModel:()=>(i._getCoreRowModel||(i._getCoreRowModel=i.options.getCoreRowModel(i)),i._getCoreRowModel()),getRowModel:()=>i.getPaginationRowModel(),getRow:(d,c)=>{let S=(c?i.getPrePaginationRowModel():i.getRowModel()).rowsById[d];if(!S&&(S=i.getCoreRowModel().rowsById[d],!S))throw new Error;return S},_getDefaultColumnDef:H(()=>[i.options.defaultColumn],d=>{var c;return d=(c=d)!=null?c:{},{header:S=>{let x=S.header.column.columnDef;return x.accessorKey?x.accessorKey:x.accessorFn?x.id:null},cell:S=>{var x,w;return(x=(w=S.renderValue())==null||w.toString==null?void 0:w.toString())!=null?x:null},...i._features.reduce((S,x)=>Object.assign(S,x.getDefaultColumnDef==null?void 0:x.getDefaultColumnDef()),{}),...d}},R(e,"debugColumns","_getDefaultColumnDef")),_getColumnDefs:()=>i.options.columns,getAllColumns:H(()=>[i._getColumnDefs()],d=>{let c=function(S,x,w){return w===void 0&&(w=0),S.map(p=>{let f=G1(i,p,w,x),h=p;return f.columns=h.columns?c(h.columns,f,w+1):[],f})};return c(d)},R(e,"debugColumns","getAllColumns")),getAllFlatColumns:H(()=>[i.getAllColumns()],d=>d.flatMap(c=>c.getFlatColumns()),R(e,"debugColumns","getAllFlatColumns")),_getAllFlatColumnsById:H(()=>[i.getAllFlatColumns()],d=>d.reduce((c,S)=>(c[S.id]=S,c),{}),R(e,"debugColumns","getAllFlatColumnsById")),getAllLeafColumns:H(()=>[i.getAllColumns(),i._getOrderColumnsFn()],(d,c)=>{let S=d.flatMap(x=>x.getLeafColumns());return c(S)},R(e,"debugColumns","getAllLeafColumns")),getColumn:d=>i._getAllFlatColumnsById()[d]};Object.assign(i,v);for(let d=0;d<i._features.length;d++){let c=i._features[d];c==null||c.createTable==null||c.createTable(i)}return i}function ym(){return e=>H(()=>[e.options.data],t=>{let n={rows:[],flatRows:[],rowsById:{}},l=function(i,a,u){a===void 0&&(a=0);let o=[];for(let r=0;r<i.length;r++){let m=j1(e,e._getRowId(i[r],r,u),i[r],r,a,void 0,u?.id);if(n.flatRows.push(m),n.rowsById[m.id]=m,o.push(m),e.options.getSubRows){var s;m.originalSubRows=e.options.getSubRows(i[r],r),(s=m.originalSubRows)!=null&&s.length&&(m.subRows=l(m.originalSubRows,a+1,m))}}return o};return n.rows=l(t),n},R(e.options,"debugTable","getRowModel",()=>e._autoResetPageIndex()))}function bm(){return e=>H(()=>[e.getState().expanded,e.getPreExpandedRowModel(),e.options.paginateExpandedRows],(t,n,l)=>!n.rows.length||t!==!0&&!Object.keys(t??{}).length||!l?n:_v(n),R(e.options,"debugTable","getExpandedRowModel"))}function _v(e){let t=[],n=l=>{var i;t.push(l),(i=l.subRows)!=null&&i.length&&l.getIsExpanded()&&l.subRows.forEach(n)};return e.rows.forEach(n),{rows:t,flatRows:e.flatRows,rowsById:e.rowsById}}function cc(e,t){return e?Ev(e)?ha.createElement(e,t):e:null}function Ev(e){return wv(e)||typeof e=="function"||Mv(e)}function wv(e){return typeof e=="function"&&(()=>{let t=Object.getPrototypeOf(e);return t.prototype&&t.prototype.isReactComponent})()}function Mv(e){return typeof e=="object"&&typeof e.$$typeof=="symbol"&&["react.memo","react.forward_ref"].includes(e.$$typeof.description)}function Sm(e){let t={state:{},onStateChange:()=>{},renderFallbackValue:null,...e},[n]=ha.useState(()=>({current:vm(t)})),[l,i]=ha.useState(()=>n.current.initialState);return n.current.setOptions(a=>({...a,...e,state:{...l,...e.state},onStateChange:u=>{i(u),e.onStateChange==null||e.onStateChange(u)}})),n.current}function no(e,t){return typeof e=="string"?e:Array.isArray(e)&&e.length>0?e.length===1?e[0].label||e[0].name||"1 Unit":`${e.length} Units`:t&&t>0?t===1?"1 Unit":`${t} Units`:"Selected Units"}var zv={symbol:"\u20B1",position:"before",digits:2,name:"PHP"};function lo(e){return e?{symbol:e.symbol||"\u20B1",position:e.position==="after"?"after":"before",digits:typeof e.digits=="number"?e.digits:2,name:e.name||"PHP"}:zv}function xm(e){return e.name==="VND"?"vi-VN":"en-US"}function Cm(e,t){return t.symbol?t.position==="after"?`${e} ${t.symbol}`:`${t.symbol}${e}`:e}function Xn(e,t,n={}){if(e==null||!Number.isFinite(e))return"\u2014";let l=lo(t),{scale:i="full",isPercent:a=!1,withSymbol:u=!1,exact:o=!1}=n;if(a){let w=`${Math.abs(e).toFixed(1)}%`;return e<-.005?`(${w})`:w}let s=xm(l),r=i==="k"?e/1e3:e,m=Math.abs(r),v=0;o?v=l.name==="VND"?0:Math.min(2,Math.max(0,l.digits)):i==="k"?v=m>0&&m<10?1:0:v=m>0&&m<1?2:0;let d=m<(v===0?.5:Math.pow(10,-v)/2),c=new Intl.NumberFormat(s,{minimumFractionDigits:v,maximumFractionDigits:v}).format(d?0:m),S=u?Cm(c,l):c;return!d&&r<0?`(${S})`:S}function _m(e,t){if(e==null||!Number.isFinite(e))return"\u2014";let n=lo(t),l=Math.abs(e),i="";l>=1e9?i=`${(l/1e9).toFixed(2)}B`:l>=1e6?i=`${(l/1e6).toFixed(l>=1e7?1:2)}M`:l>=1e3?i=`${(l/1e3).toFixed(l>=1e5?0:1)}K`:i=new Intl.NumberFormat(xm(n),{maximumFractionDigits:0}).format(l);let a=Cm(i,n);return e<-.005?`(${a})`:a}function Em(e){if(e==null||!Number.isFinite(e))return"";if(Math.abs(e)<.05)return"0%";let t=e>0?"+":"-",n=Math.abs(e),l=n>=10?Math.round(n).toString():n.toFixed(1);return`${t}${l}%`}function io(e){if(e==null||!Number.isFinite(e))return"";let t=Math.abs(e);if(t<.05)return"0.0%";let n=`${t.toFixed(1)}%`;return e<0?`(${n})`:n}function wm(e,t=!0){return e==null||!Number.isFinite(e)||Math.abs(e)<5?null:(t?e>0:e<0)?"favourable":"adverse"}function di(e,t){if(!e||!t)return"";let n=l=>{let i=l.split("-").map(Number);if(i.length!==3||!i[0])return l;let a=new Date(Date.UTC(i[0],i[1]-1,i[2]));return new Intl.DateTimeFormat("en-GB",{day:"2-digit",month:"short",year:"numeric",timeZone:"UTC"}).format(a)};return`${n(e)} \u2013 ${n(t)}`}var y=bl(mn(),1);function va(e){let t=e.getFullYear(),n=String(e.getMonth()+1).padStart(2,"0"),l=String(e.getDate()).padStart(2,"0");return`${t}-${n}-${l}`}function Mm(e){let{options:t,data:n,filters:l,loading:i,refreshing:a,previousPageName:u,onToggleSidebar:o,onBack:s,onApplyFilters:r,onRefresh:m,onOpenReviewSales:v,onOpenSourceDetail:d,onOpenIssues:c}=e,[S,x]=(0,y.useState)(!1),[w,p]=(0,y.useState)(!1),[f,h]=(0,y.useState)(!1),[b,z]=(0,y.useState)(l.date_from),[_,E]=(0,y.useState)(l.date_to),[A,F]=(0,y.useState)(l.company_ids),[N,Q]=(0,y.useState)(l.consolidate),se=(0,y.useRef)(null),Me=(0,y.useRef)(null),ke=(0,y.useRef)(null);(0,y.useEffect)(()=>{z(l.date_from),E(l.date_to)},[l.date_from,l.date_to]),(0,y.useEffect)(()=>{F(l.company_ids),Q(l.consolidate)},[l.company_ids,l.consolidate]),(0,y.useEffect)(()=>{let T=Ue=>{let et=Ue.target;se.current&&et&&!se.current.contains(et)&&x(!1),Me.current&&et&&!Me.current.contains(et)&&p(!1),ke.current&&et&&!ke.current.contains(et)&&h(!1)},ne=Ue=>{Ue.key==="Escape"&&(x(!1),p(!1),h(!1))};return document.addEventListener("mousedown",T),document.addEventListener("keydown",ne),()=>{document.removeEventListener("mousedown",T),document.removeEventListener("keydown",ne)}},[]);let K=t?.companies||[],zt=(0,y.useMemo)(()=>{if(t?.years?.length)return t.years;let T=l.year||new Date().getFullYear();return[T,T-1]},[t?.years,l.year]),Ot=(0,y.useMemo)(()=>{let T=K.filter(ne=>l.company_ids.includes(ne.id));return K.length?T.length===K.length?`All Units (${K.length})`:T.length===1?T[0].name:T.length===0?"Select Units":`${T.length} Units`:"Units"},[K,l.company_ids]),Te=n?.issues?.length||0,re=n?.notes?.length||0,cn=n?.scope_status||"ready",Qe=T=>{T!==l.mode&&r({mode:T})},Ie=T=>{x(!1),!(T===l.year&&l.mode==="months")&&r({year:T,mode:"months"})},fn=T=>{let ne=new Date,Ue=ne.getFullYear(),et=ne.getMonth(),Gt="",tt="";if(T==="this_month")Gt=va(new Date(Ue,et,1)),tt=va(new Date(Ue,et+1,0));else if(T==="last_month")Gt=va(new Date(Ue,et-1,1)),tt=va(new Date(Ue,et,0));else if(T==="ytd")Gt=`${Ue}-01-01`,tt=va(ne);else{let ya=l.year||Ue;Gt=`${ya}-01-01`,tt=`${ya}-12-31`}z(Gt),E(tt),p(!1),r({date_from:Gt,date_to:tt,mode:"units"})},$n=()=>{if(!b||!_)return;let T=b<=_?b:_,ne=b<=_?_:b;p(!1),r({date_from:T,date_to:ne,mode:"units"})},hl=T=>{F(ne=>ne.includes(T)?ne.filter(Ue=>Ue!==T):[...ne,T])},dn=()=>{A.length&&(h(!1),r({company_ids:A,consolidate:N}))},Zn=()=>{F(l.company_ids),Q(l.consolidate),x(!1),p(!1),h(T=>!T)};return y.default.createElement("header",{className:"sm-pnl-head"},y.default.createElement("div",{className:"sm-pnl-head-left"},o&&y.default.createElement("button",{type:"button",className:"sm-pnl-nav-btn sm-pnl-sidebar-btn sm-pt-sidebar-btn",onClick:o,title:"Toggle sidebar","aria-label":"Toggle sidebar"},y.default.createElement("svg",{width:"17",height:"17",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"1.9",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"},y.default.createElement("rect",{x:"3",y:"4",width:"18",height:"16",rx:"3"}),y.default.createElement("line",{x1:"9",y1:"4",x2:"9",y2:"20"}))),s&&y.default.createElement("button",{type:"button",className:"sm-pnl-nav-btn sm-pnl-back-btn",onClick:s,title:u?`Back to ${u}`:"Back","aria-label":"Back"},y.default.createElement("svg",{width:"14",height:"14",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"2.2",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"},y.default.createElement("line",{x1:"19",y1:"12",x2:"5",y2:"12"}),y.default.createElement("polyline",{points:"12 19 5 12 12 5"})),y.default.createElement("span",{className:"sm-pnl-back-lbl"},u||"Back")),y.default.createElement("h1",{className:"sm-pnl-title"},"Company P&L"),n&&y.default.createElement("button",{type:"button",className:`sm-pnl-status-pill ${cn==="review"?"is-review":"is-ready"}`,onClick:c,title:cn==="review"?`View ${Te} review item(s) and notes`:re>0?`View ${re} reporting note(s)`:"Report status & assumptions"},y.default.createElement("span",{className:"sm-pnl-status-dot","aria-hidden":"true"}),cn==="review"?`Review Needed${Te>0?` \xB7 ${Te}`:""}`:"Ready")),y.default.createElement("div",{className:"sm-pnl-head-right"},y.default.createElement("div",{className:"sm-pnl-seg",role:"tablist","aria-label":"Matrix breakdown mode"},y.default.createElement("button",{type:"button",role:"tab","aria-selected":l.mode==="months",className:l.mode==="months"?"is-active":"",onClick:()=>Qe("months"),disabled:i},"By Month"),y.default.createElement("button",{type:"button",role:"tab","aria-selected":l.mode==="units",className:l.mode==="units"?"is-active":"",onClick:()=>Qe("units"),disabled:i},"By Branch")),l.mode==="months"?y.default.createElement("div",{className:"sm-pnl-pop-wrap",ref:se},y.default.createElement("button",{type:"button",className:"sm-pnl-ctl-btn",onClick:()=>{h(!1),p(!1),x(T=>!T)},"aria-expanded":S,"aria-haspopup":"listbox",disabled:i},y.default.createElement("svg",{width:"14",height:"14",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"2",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"},y.default.createElement("rect",{x:"3",y:"4",width:"18",height:"18",rx:"2"}),y.default.createElement("line",{x1:"16",y1:"2",x2:"16",y2:"6"}),y.default.createElement("line",{x1:"8",y1:"2",x2:"8",y2:"6"}),y.default.createElement("line",{x1:"3",y1:"10",x2:"21",y2:"10"})),y.default.createElement("span",null,"FY ",l.year),y.default.createElement("svg",{className:`sm-pnl-chev ${S?"is-open":""}`,width:"13",height:"13",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"2.2",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"},y.default.createElement("polyline",{points:"6 9 12 15 18 9"}))),S&&y.default.createElement("div",{className:"sm-pnl-popover sm-pnl-year-pop",role:"listbox","aria-label":"Select fiscal year"},y.default.createElement("div",{className:"sm-pnl-pop-label"},"Fiscal Year"),zt.map(T=>y.default.createElement("button",{key:T,type:"button",role:"option","aria-selected":T===l.year,className:`sm-pnl-pop-item ${T===l.year?"is-selected":""}`,onClick:()=>Ie(T)},y.default.createElement("span",null,"FY ",T),T===l.year&&y.default.createElement("svg",{width:"14",height:"14",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"2.5",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"},y.default.createElement("polyline",{points:"20 6 9 17 4 12"})))))):y.default.createElement("div",{className:"sm-pnl-pop-wrap",ref:Me},y.default.createElement("button",{type:"button",className:"sm-pnl-ctl-btn",onClick:()=>{h(!1),x(!1),p(T=>!T)},"aria-expanded":w,disabled:i,title:"Select reporting period"},y.default.createElement("svg",{width:"14",height:"14",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"2",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"},y.default.createElement("rect",{x:"3",y:"4",width:"18",height:"18",rx:"2"}),y.default.createElement("line",{x1:"16",y1:"2",x2:"16",y2:"6"}),y.default.createElement("line",{x1:"8",y1:"2",x2:"8",y2:"6"}),y.default.createElement("line",{x1:"3",y1:"10",x2:"21",y2:"10"})),y.default.createElement("span",null,di(l.date_from,l.date_to)||"Select Dates"),y.default.createElement("svg",{className:`sm-pnl-chev ${w?"is-open":""}`,width:"13",height:"13",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"2.2",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"},y.default.createElement("polyline",{points:"6 9 12 15 18 9"}))),w&&y.default.createElement("div",{className:"sm-pnl-popover sm-pnl-date-pop"},y.default.createElement("div",{className:"sm-pnl-pop-label"},"Quick Range"),y.default.createElement("div",{className:"sm-pnl-date-presets"},y.default.createElement("button",{type:"button",onClick:()=>fn("this_month")},"This Month"),y.default.createElement("button",{type:"button",onClick:()=>fn("last_month")},"Last Month"),y.default.createElement("button",{type:"button",onClick:()=>fn("ytd")},"Year to Date"),y.default.createElement("button",{type:"button",onClick:()=>fn("full_year")},"FY ",l.year)),y.default.createElement("div",{className:"sm-pnl-pop-divider"}),y.default.createElement("div",{className:"sm-pnl-date-fields"},y.default.createElement("label",{className:"sm-pnl-date-field"},y.default.createElement("span",null,"From"),y.default.createElement("input",{type:"date",value:b,onChange:T=>z(T.target.value)})),y.default.createElement("label",{className:"sm-pnl-date-field"},y.default.createElement("span",null,"To"),y.default.createElement("input",{type:"date",value:_,onChange:T=>E(T.target.value)}))),y.default.createElement("div",{className:"sm-pnl-pop-foot"},y.default.createElement("button",{type:"button",className:"sm-pnl-btn-ghost",onClick:()=>p(!1)},"Cancel"),y.default.createElement("button",{type:"button",className:"sm-pnl-btn-brand",onClick:$n,disabled:!b||!_},"Apply")))),y.default.createElement("div",{className:"sm-pnl-pop-wrap",ref:ke},y.default.createElement("button",{type:"button",className:"sm-pnl-ctl-btn",onClick:Zn,"aria-expanded":f,disabled:i||!K.length,title:K.filter(T=>l.company_ids.includes(T.id)).map(T=>T.name).join(" \xB7 ")},y.default.createElement("svg",{width:"14",height:"14",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"2",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"},y.default.createElement("path",{d:"M3 21h18"}),y.default.createElement("path",{d:"M5 21V7l8-4v18"}),y.default.createElement("path",{d:"M19 21V11l-6-4"}),y.default.createElement("path",{d:"M9 9v.01"}),y.default.createElement("path",{d:"M9 12v.01"}),y.default.createElement("path",{d:"M9 15v.01"})),y.default.createElement("span",{className:"sm-pnl-ctl-ellipsis"},Ot),l.consolidate&&l.company_ids.length>1&&y.default.createElement("span",{className:"sm-pnl-elim-dot",title:"Internal trade elimination enabled","aria-hidden":"true"}),y.default.createElement("svg",{className:`sm-pnl-chev ${f?"is-open":""}`,width:"13",height:"13",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"2.2",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"},y.default.createElement("polyline",{points:"6 9 12 15 18 9"}))),f&&y.default.createElement("div",{className:"sm-pnl-popover sm-pnl-unit-pop"},y.default.createElement("div",{className:"sm-pnl-pop-head-row"},y.default.createElement("span",{className:"sm-pnl-pop-label"},"Business Units"),y.default.createElement("div",{className:"sm-pnl-pop-quick"},y.default.createElement("button",{type:"button",onClick:()=>F(K.map(T=>T.id))},"All"),y.default.createElement("button",{type:"button",onClick:()=>F(K.length?[K[0].id]:[])},"Reset"))),y.default.createElement("div",{className:"sm-pnl-unit-list"},K.map(T=>{let ne=A.includes(T.id),Ue=!!(T.parent_id&&!T.is_root);return y.default.createElement("label",{key:T.id,className:`sm-pnl-unit-opt ${Ue?"is-child":""} ${ne?"is-checked":""}`},y.default.createElement("input",{type:"checkbox",checked:ne,onChange:()=>hl(T.id)}),y.default.createElement("span",{className:"sm-pnl-unit-name"},T.name),T.is_root&&y.default.createElement("span",{className:"sm-pnl-unit-tag"},"HQ"))})),y.default.createElement("div",{className:"sm-pnl-pop-divider"}),y.default.createElement("label",{className:"sm-pnl-switch-row"},y.default.createElement("div",{className:"sm-pnl-switch-copy"},y.default.createElement("span",{className:"sm-pnl-switch-title"},"Eliminate Internal Trade"),y.default.createElement("span",{className:"sm-pnl-switch-sub"},"Removes matched inter-company trade")),y.default.createElement("button",{type:"button",role:"switch","aria-checked":N,className:`sm-pnl-switch ${N?"is-on":""}`,onClick:()=>Q(T=>!T)},y.default.createElement("span",{className:"sm-pnl-switch-thumb"}))),y.default.createElement("div",{className:"sm-pnl-pop-foot"},y.default.createElement("button",{type:"button",className:"sm-pnl-btn-ghost",onClick:()=>h(!1)},"Cancel"),y.default.createElement("button",{type:"button",className:"sm-pnl-btn-brand",onClick:dn,disabled:!A.length},"Apply (",A.length,")")))),y.default.createElement("span",{className:"sm-pnl-head-sep","aria-hidden":"true"}),y.default.createElement("button",{type:"button",className:"sm-pnl-ctl-btn",onClick:v,disabled:i,title:"Open sales source reconciliation"},y.default.createElement("span",null,"Review Sales")),y.default.createElement("button",{type:"button",className:"sm-pnl-ctl-btn",onClick:d,disabled:i,title:"Inspect underlying P&L source lines"},y.default.createElement("span",null,"Source Detail")),y.default.createElement("button",{type:"button",className:"sm-pnl-ctl-btn is-icon",onClick:m,disabled:i||a,title:"Refresh P&L","aria-label":"Refresh P&L"},y.default.createElement("svg",{className:a?"sm-pnl-spin":"",width:"15",height:"15",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"2.1",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"},y.default.createElement("path",{d:"M21 12a9 9 0 1 1-2.64-6.36"}),y.default.createElement("polyline",{points:"21 3 21 9 15 9"})))))}function zm({open:e,data:t,onClose:n,onOpenReviewSales:l,onOpenSourceDetail:i}){if((0,y.useEffect)(()=>{if(!e)return;let s=r=>{r.key==="Escape"&&n()};return window.addEventListener("keydown",s),()=>window.removeEventListener("keydown",s)},[e,n]),!e||!t)return null;let a=t.issues||[],u=t.notes||[],o=t.scope_status==="review"||a.length>0;return y.default.createElement("div",{className:"sm-pnl-modal-backdrop",role:"dialog","aria-modal":"true","aria-labelledby":"sm-pnl-issues-title",onMouseDown:s=>{s.target===s.currentTarget&&n()}},y.default.createElement("div",{className:"sm-pnl-modal"},y.default.createElement("div",{className:"sm-pnl-modal-head"},y.default.createElement("div",{className:"sm-pnl-modal-title-wrap"},y.default.createElement("span",{className:`sm-pnl-status-pill ${o?"is-review":"is-ready"}`},y.default.createElement("span",{className:"sm-pnl-status-dot","aria-hidden":"true"}),o?"Review Needed":"Ready"),y.default.createElement("h2",{id:"sm-pnl-issues-title"},"P&L Review Notes & Scope")),y.default.createElement("button",{type:"button",className:"sm-pnl-modal-close",onClick:n,"aria-label":"Close review notes"},y.default.createElement("svg",{width:"16",height:"16",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"2.2",strokeLinecap:"round",strokeLinejoin:"round"},y.default.createElement("line",{x1:"18",y1:"6",x2:"6",y2:"18"}),y.default.createElement("line",{x1:"6",y1:"6",x2:"18",y2:"18"})))),y.default.createElement("div",{className:"sm-pnl-modal-body"},y.default.createElement("div",{className:"sm-pnl-modal-meta"},y.default.createElement("div",null,y.default.createElement("span",null,"Scope"),y.default.createElement("strong",null,no(t.unit_summary,t.company_ids?.length))),y.default.createElement("div",null,y.default.createElement("span",null,"Closed Through"),y.default.createElement("strong",null,t.closed_through||"\u2014")),y.default.createElement("div",null,y.default.createElement("span",null,"Eliminated Pairs"),y.default.createElement("strong",null,t.matched_internal_pairs??0))),a.length>0?y.default.createElement("div",{className:"sm-pnl-modal-section"},y.default.createElement("h3",null,"Unresolved Items (",a.length,")"),y.default.createElement("ul",{className:"sm-pnl-issue-list"},a.map((s,r)=>y.default.createElement("li",{key:r,className:"sm-pnl-issue-item"},y.default.createElement("span",{className:"sm-pnl-issue-badge","aria-hidden":"true"},"!"),y.default.createElement("span",null,s))))):y.default.createElement("div",{className:"sm-pnl-modal-ok"},y.default.createElement("svg",{width:"18",height:"18",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"2.2",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"},y.default.createElement("path",{d:"M22 11.08V12a10 10 0 1 1-5.93-9.14"}),y.default.createElement("polyline",{points:"22 4 12 14.01 9 11.01"})),y.default.createElement("span",null,"No blocking scope or reconciliation issues found for this selection.")),u.length>0&&y.default.createElement("div",{className:"sm-pnl-modal-section"},y.default.createElement("h3",null,"Reporting Notes (",u.length,")"),y.default.createElement("ul",{className:"sm-pnl-note-list"},u.map((s,r)=>y.default.createElement("li",{key:r},s))))),y.default.createElement("div",{className:"sm-pnl-modal-foot"},y.default.createElement("button",{type:"button",className:"sm-pnl-btn-ghost",onClick:i},"Open Source Detail"),y.default.createElement("div",{className:"sm-pnl-modal-foot-right"},y.default.createElement("button",{type:"button",className:"sm-pnl-btn-ghost",onClick:n},"Close"),y.default.createElement("button",{type:"button",className:"sm-pnl-btn-brand",onClick:()=>{n(),l()}},"Review Sales Sources")))))}var M=bl(mn(),1);var ao=112,Mt=12,fc=8;function Am(e){return e==="closed"?"Closed":e==="provisional"?"Provisional":e==="future"?"Future":e?e.charAt(0).toUpperCase()+e.slice(1):""}function Dm({mode:e,dateFrom:t,dateTo:n,currency:l,scale:i,columns:a,quarters:u,metrics:o,selectedMetricKey:s,onSelectMetricKey:r,hoveredColKey:m,onHoverColKey:v,onBarClick:d}){let[c,S]=(0,M.useState)(!1),x=(0,M.useRef)(null);(0,M.useEffect)(()=>{let _=A=>{x.current&&!x.current.contains(A.target)&&S(!1)},E=A=>{A.key==="Escape"&&S(!1)};return document.addEventListener("mousedown",_),document.addEventListener("keydown",E),()=>{document.removeEventListener("mousedown",_),document.removeEventListener("keydown",E)}},[]);let w=(0,M.useMemo)(()=>o.length?o.find(_=>_.key===s)||o[0]:null,[o,s]),p=(0,M.useMemo)(()=>{let _=new Map;return(w?.bars||[]).forEach(E=>_.set(E.key,E)),_},[w]),f=(0,M.useMemo)(()=>{let _=a.map(K=>p.get(K.key)?.value).filter(K=>K!=null&&Number.isFinite(K)),E=Math.max(0,..._),A=Math.min(0,..._),F=A<-.01,N=ao-Mt-fc;if(!F){let K=E>0?E*1.08:1;return{hasNeg:!1,baselineY:Mt+N,maxPos:K,minNeg:0,plotH:N}}let Q=Math.max(1,E-A)*1.1,se=E/(E-A||1),Me=Math.max(.22,Math.min(.82,se));return{hasNeg:!0,baselineY:Mt+N*Me,maxPos:E>0?E*1.1:Q*Me,minNeg:Math.abs(A)*1.1,plotH:N}},[a,p]),h=(0,M.useMemo)(()=>u&&u.length>0&&u.reduce((E,A)=>E+(A.span||0),0)===a.length?u:a.length?[{label:e==="units"?`Branches & Units \xB7 ${di(t,n)}`:"Reporting Period",state:"",span:a.length}]:[],[u,a.length,e,t,n]),b=(0,M.useMemo)(()=>{let _=w?.margin_pct;if(_==null||!Number.isFinite(_))return null;let E=_<0,A=E?-40:0,F=100,Q=(Math.max(A,Math.min(F,_))-A)/(F-A)*100,se=(0-A)/(F-A)*100,Me=se,ke=0,K="positive";return _<0?(Me=Q,ke=Math.max(2,se-Q),K="negative"):(Me=se,ke=Math.max(2,Q-se),K=w?.positive_is_good===!1?"cost":"positive"),{pct:_,isSignedScale:E,markerLeft:Q,zeroLeft:se,fillLeft:Me,fillWidth:ke,fillTone:K}},[w]),z=a.length;return M.default.createElement(M.default.Fragment,null,M.default.createElement("tr",{className:"sm-pnl-chart-top"},M.default.createElement("th",{className:"sm-pnl-pin-left sm-pnl-chart-metric-th",scope:"col"},M.default.createElement("div",{className:"sm-pnl-metric-dd",ref:x},M.default.createElement("button",{type:"button",className:"sm-pnl-metric-trigger",onClick:()=>S(_=>!_),"aria-expanded":c,"aria-haspopup":"listbox",disabled:!o.length},M.default.createElement("span",{className:"sm-pnl-metric-name"},w?.label||"Net Sales"),M.default.createElement("svg",{className:`sm-pnl-chev ${c?"is-open":""}`,width:"14",height:"14",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"2.1",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"},M.default.createElement("polyline",{points:"6 9 12 15 18 9"}))),c&&M.default.createElement("div",{className:"sm-pnl-popover sm-pnl-metric-pop",role:"listbox","aria-label":"Chart metric"},M.default.createElement("div",{className:"sm-pnl-pop-label"},"Chart Metric"),o.map(_=>M.default.createElement("button",{key:_.key,type:"button",role:"option","aria-selected":_.key===w?.key,className:`sm-pnl-pop-item ${_.key===w?.key?"is-selected":""}`,onClick:()=>{r(_.key),S(!1)}},M.default.createElement("span",null,_.label),_.key===w?.key&&M.default.createElement("svg",{width:"14",height:"14",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"2.5",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"},M.default.createElement("polyline",{points:"20 6 9 17 4 12"}))))))),h.map((_,E)=>M.default.createElement("th",{key:`${_.label}-${E}`,colSpan:_.span,scope:"colgroup",className:`sm-pnl-q-th ${_.state==="provisional"?"is-provisional":""} ${_.state==="future"?"is-future":""}`},M.default.createElement("span",{className:"sm-pnl-q-label"},_.label),_.state&&M.default.createElement("span",{className:`sm-pnl-q-state is-${_.state}`},Am(_.state)))),M.default.createElement("th",{colSpan:2,scope:"colgroup",className:"sm-pnl-pin-right-span sm-pnl-summary-th"},M.default.createElement("span",null,e==="months"?"YTD Outlook":"Period Total"),M.default.createElement("span",{className:"sm-pnl-summary-sub"},"% of Net Sales"))),M.default.createElement("tr",{className:"sm-pnl-chart-strip"},M.default.createElement("td",{className:"sm-pnl-pin-left sm-pnl-chart-legend-td"},M.default.createElement("div",{className:"sm-pnl-chart-legend"},M.default.createElement("div",{className:"sm-pnl-leg-item"},M.default.createElement("span",null,"Closed"),M.default.createElement("i",{className:"sm-pnl-leg-pill is-closed","aria-hidden":"true"})),M.default.createElement("div",{className:"sm-pnl-leg-item"},M.default.createElement("span",null,"Provisional"),M.default.createElement("i",{className:"sm-pnl-leg-pill is-provisional","aria-hidden":"true"})),M.default.createElement("div",{className:"sm-pnl-leg-item"},M.default.createElement("span",null,"Negative"),M.default.createElement("i",{className:"sm-pnl-leg-pill is-negative","aria-hidden":"true"})),i==="k"&&M.default.createElement("div",{className:"sm-pnl-leg-scale"},l.symbol," thousands"))),a.map((_,E)=>{let A=p.get(_.key),F=A?.value??null,N=A?.state||_.state||"closed",Q=m===_.key,se=F!==null&&Number.isFinite(F),Me=se&&F<-.005,ke=se&&Math.abs(F)<=.005,K=f.baselineY,zt=0;if(se&&!ke)if(Me){let Ie=ao-fc-f.baselineY;zt=Math.max(4,Math.min(Ie,Math.abs(F)/(f.minNeg||1)*Ie)),K=f.baselineY}else{let Ie=f.baselineY-Mt;zt=Math.max(4,Math.min(Ie,F/(f.maxPos||1)*Ie)),K=f.baselineY-zt}let Ot="#009B0F";!se||ke?Ot="#D9D9D4":Me?Ot="#C93545":N==="provisional"?Ot="#D99B26":N==="future"&&(Ot="#C8C8C2");let Te=Mt,re=ao-Mt-fc,cn=e==="months"&&E<z-1&&_.quarter&&a[E+1]?.quarter!==_.quarter,Qe=E<=1?"is-left":E>=z-2?"is-right":"is-center";return M.default.createElement("td",{key:_.key,className:`sm-pnl-bar-td ${Q?"is-hovered":""} ${N==="provisional"?"is-provisional":""} ${cn?"is-q-end":""}`,onMouseEnter:()=>v(_.key),onMouseLeave:()=>v(null),onClick:()=>d&&w&&d(_,w.key)},M.default.createElement("div",{className:"sm-pnl-bar-stage"},M.default.createElement("svg",{className:"sm-pnl-bar-svg",viewBox:`0 0 44 ${ao}`,preserveAspectRatio:"none","aria-hidden":"true"},M.default.createElement("line",{x1:"0",y1:Mt+re*.25,x2:"44",y2:Mt+re*.25,stroke:"#F1F1EE",strokeWidth:"1"}),M.default.createElement("line",{x1:"0",y1:Mt+re*.5,x2:"44",y2:Mt+re*.5,stroke:"#F1F1EE",strokeWidth:"1"}),M.default.createElement("line",{x1:"0",y1:Mt+re*.75,x2:"44",y2:Mt+re*.75,stroke:"#F1F1EE",strokeWidth:"1"}),f.hasNeg&&M.default.createElement("line",{x1:"0",y1:f.baselineY,x2:"44",y2:f.baselineY,stroke:"#DCDCD6",strokeWidth:"1",strokeDasharray:"2 2"}),M.default.createElement("rect",{x:"14",y:Te,width:"16",height:re,rx:"5",fill:Q?"#ECECE8":"#F5F5F2"}),se&&zt>0?M.default.createElement("rect",{x:"16",y:K,width:"12",height:zt,rx:"4",fill:Ot,opacity:Q?1:.92}):M.default.createElement("rect",{x:"16",y:f.baselineY-2,width:"12",height:"2",rx:"1",fill:"#DCDCD7"})),Q&&M.default.createElement("div",{className:`sm-pnl-bar-tip ${Qe}`,role:"tooltip"},M.default.createElement("div",{className:"sm-pnl-bar-tip-head"},M.default.createElement("strong",null,_.full_label||_.label),M.default.createElement("span",{className:`sm-pnl-bar-tip-st is-${N}`},Am(N))),M.default.createElement("div",{className:`sm-pnl-bar-tip-val ${Me?"is-neg":""}`},se?Xn(F,l,{scale:"full",withSymbol:!0,exact:!0}):"Not closed"))))}),M.default.createElement("td",{colSpan:2,className:"sm-pnl-pin-right-span sm-pnl-summary-td"},M.default.createElement("div",{className:"sm-pnl-summary-box"},M.default.createElement("div",{className:"sm-pnl-summary-metric"},w?.label||"Net Sales"),M.default.createElement("div",{className:"sm-pnl-summary-val-row"},M.default.createElement("strong",{className:`sm-pnl-summary-total ${w?.total!==null&&w?.total!==void 0&&w.total<0?"is-neg":""}`,title:w?.total!==null&&w?.total!==void 0?Xn(w.total,l,{withSymbol:!0,exact:!0}):""},_m(w?.total,l)),b&&M.default.createElement("span",{className:`sm-pnl-summary-pct ${b.pct<0?"is-neg":w?.positive_is_good===!1?"is-cost":"is-pos"}`},b.pct<0?`(${Math.abs(b.pct).toFixed(1)}%)`:`${b.pct.toFixed(1)}%`)),b?M.default.createElement("div",{className:"sm-pnl-gauge-wrap","aria-label":`${b.pct.toFixed(1)}% of net sales`},M.default.createElement("div",{className:"sm-pnl-gauge-track"},M.default.createElement("div",{className:`sm-pnl-gauge-fill is-${b.fillTone}`,style:{left:`${b.fillLeft}%`,width:`${b.fillWidth}%`}}),M.default.createElement("span",{className:"sm-pnl-gauge-needle",style:{left:`${b.markerLeft}%`}})),M.default.createElement("div",{className:"sm-pnl-gauge-ticks"},M.default.createElement("span",null,b.isSignedScale?"-40%":"0%"),M.default.createElement("span",null,b.isSignedScale?"0%":"50%"),M.default.createElement("span",null,"100%"))):M.default.createElement("div",{className:"sm-pnl-summary-muted"},"No recognized net sales yet")))))}function Av({icon:e}){let t=(e||"other").toLowerCase();return t==="sales"||t==="revenue"?g.default.createElement("span",{className:"sm-pnl-row-ico is-sales","aria-hidden":"true"},g.default.createElement("svg",{width:"14",height:"14",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"1.9",strokeLinecap:"round",strokeLinejoin:"round"},g.default.createElement("ellipse",{cx:"12",cy:"6",rx:"7",ry:"3"}),g.default.createElement("path",{d:"M5 6v6c0 1.66 3.13 3 7 3s7-1.34 7-3V6"}),g.default.createElement("path",{d:"M5 12v6c0 1.66 3.13 3 7 3s7-1.34 7-3v-6"}))):t==="cogs"||t==="goods"?g.default.createElement("span",{className:"sm-pnl-row-ico is-cogs","aria-hidden":"true"},g.default.createElement("svg",{width:"14",height:"14",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"1.9",strokeLinecap:"round",strokeLinejoin:"round"},g.default.createElement("path",{d:"M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"}),g.default.createElement("polyline",{points:"3.27 6.96 12 12.01 20.73 6.96"}),g.default.createElement("line",{x1:"12",y1:"22.08",x2:"12",y2:"12"}))):t==="opex"||t==="operating"?g.default.createElement("span",{className:"sm-pnl-row-ico is-opex","aria-hidden":"true"},g.default.createElement("svg",{width:"14",height:"14",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"1.9",strokeLinecap:"round",strokeLinejoin:"round"},g.default.createElement("rect",{x:"2",y:"7",width:"20",height:"14",rx:"2"}),g.default.createElement("path",{d:"M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"}),g.default.createElement("line",{x1:"2",y1:"13",x2:"22",y2:"13"}))):t==="supplies"||t==="logistics"?g.default.createElement("span",{className:"sm-pnl-row-ico is-supplies","aria-hidden":"true"},g.default.createElement("svg",{width:"14",height:"14",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"1.9",strokeLinecap:"round",strokeLinejoin:"round"},g.default.createElement("rect",{x:"1",y:"3",width:"15",height:"13",rx:"1.5"}),g.default.createElement("polygon",{points:"16 8 20 8 23 11 23 16 16 16 16 8"}),g.default.createElement("circle",{cx:"5.5",cy:"18.5",r:"2.5"}),g.default.createElement("circle",{cx:"18.5",cy:"18.5",r:"2.5"}))):g.default.createElement("span",{className:"sm-pnl-row-ico is-other","aria-hidden":"true"},g.default.createElement("svg",{width:"14",height:"14",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"1.9",strokeLinecap:"round",strokeLinejoin:"round"},g.default.createElement("circle",{cx:"12",cy:"12",r:"9"}),g.default.createElement("line",{x1:"12",y1:"8",x2:"12",y2:"12"}),g.default.createElement("line",{x1:"12",y1:"16",x2:"12.01",y2:"16"})))}function Tm(e,t){if(e.row_type==="subtotal"||e.row_type==="ratio"||e.total!==null&&e.total!==void 0&&Math.abs(e.total)>.005)return!1;for(let n of t){let l=e.values?.[n];if(l!=null&&Math.abs(l)>.005)return!1}return!0}function Dv(e,t,n,l){let i=t.trim().toLowerCase(),a=u=>{let o=[];for(let s of u){let r=s.children?.length?a(s.children):[],m=!i||s.label.toLowerCase().includes(i)||(s.subtitle||"").toLowerCase().includes(i)||(s.code||"").toLowerCase().includes(i);i&&!m&&r.length===0||n&&s.row_type==="item"&&r.length===0&&Tm(s,l)||n&&s.row_type==="group"&&r.length===0&&Tm(s,l)||o.push({...s,children:r})}return o};return a(e)}function Tv(e){let t={},n=new Set(["grp_net_sales","grp_cogs","grp_opex","net_sales","cogs","opex"]),l=!1;for(let i of e)i.children?.length&&(n.has(i.id)||n.has(i.code))&&(t[i.id]=!0,l=!0);if(!l){let i=0;for(let a of e)a.row_type==="group"&&a.children?.length&&i<3&&(t[a.id]=!0,i++)}return t}function Fm(e){let t=[],n=l=>{for(let i of l)i.children&&i.children.length>0&&(t.push(i.id),n(i.children))};return n(e),t}function Fv(e){return`"${(e==null?"":String(e)).replace(/"/g,'""')}"`}function Nm(e){let{options:t,data:n,filters:l,loading:i,refreshing:a,drilling:u,error:o,previousPageName:s,onToggleSidebar:r,onBack:m,onApplyFilters:v,onRefresh:d,onDrilldown:c,onOpenReviewSales:S,onOpenSourceDetail:x}=e,[w,p]=(0,g.useState)(""),[f,h]=(0,g.useState)(!1),[b,z]=(0,g.useState)("pct_sales"),[_,E]=(0,g.useState)("full"),[A,F]=(0,g.useState)("net_sales"),[N,Q]=(0,g.useState)({}),[se,Me]=(0,g.useState)(null),[ke,K]=(0,g.useState)(!1),zt=(0,g.useRef)(null),Ot=(0,g.useRef)(""),Te=(0,g.useMemo)(()=>lo(n?.currency||t?.currency),[n?.currency,t?.currency]),re=n?.columns||[],cn=(0,g.useMemo)(()=>re.map(D=>D.key),[re]),Qe=n?.rows||[],Ie=n?.chart_metrics||[];(0,g.useEffect)(()=>{if(!n)return;let D=`${n.mode}|${n.year}|${n.date_from}|${n.date_to}|${(n.company_ids||[]).join(",")}|${Qe.map(U=>U.id).join(",")}`;D!==Ot.current&&(Ot.current=D,Q(Tv(Qe)))},[n,Qe]),(0,g.useEffect)(()=>{Ie.length&&(Ie.some(D=>D.key===A)||F(Ie[0].key))},[Ie,A]);let fn=(0,g.useMemo)(()=>{let D=U=>{for(let ge of U)if(ge.mom_pct&&Object.values(ge.mom_pct).some(le=>le!=null)||ge.children?.length&&D(ge.children))return!0;return!1};return D(Qe)},[Qe]);(0,g.useEffect)(()=>{b==="mom"&&!fn&&n?.mode==="units"&&z("pct_sales")},[b,fn,n?.mode]),(0,g.useEffect)(()=>{let D=U=>{if(U.key!=="/"||U.ctrlKey||U.metaKey||U.altKey||ke)return;let ge=U.target;ge&&(ge.isContentEditable||["INPUT","TEXTAREA","SELECT"].includes(ge.tagName))||zt.current&&(U.preventDefault(),zt.current.focus())};return window.addEventListener("keydown",D),()=>window.removeEventListener("keydown",D)},[ke]);let $n=(0,g.useMemo)(()=>Dv(Qe,w,f,cn),[Qe,w,f,cn]),hl=(0,g.useMemo)(()=>{if(!w.trim())return N;let D={};return Fm($n).forEach(U=>{D[U]=!0}),D},[w,N,$n]),dn=(0,g.useMemo)(()=>Fm($n),[$n]),Zn=(0,g.useMemo)(()=>dn.length?hl===!0?!0:dn.every(D=>!!hl[D]):!1,[dn,hl]),T=(0,g.useCallback)(()=>{if(Zn)Q({});else{let D={};dn.forEach(U=>{D[U]=!0}),Q(D)}},[Zn,dn]),ne=(0,g.useCallback)((D,U)=>{!n||!D.drillable||u||c({row_code:D.code,col_key:U?U.key:"total",date_from:U?U.date_from:n.date_from,date_to:U?U.date_to:n.date_to,company_ids:n.company_ids,consolidate:n.consolidate,unit_id:U?.unit_id??null,child_type:D.child_type??null,child_id:D.child_id??null})},[n,u,c]),Ue=(0,g.useCallback)((D,U)=>{if(!n||u)return;let ge=At=>{for(let Fe of At){if(Fe.code===U||Fe.id===U)return Fe;if(Fe.children?.length){let O=ge(Fe.children);if(O)return O}}return null},le=ge(Qe);le&&le.drillable&&ne(le,D)},[n,u,Qe,ne]),et=(0,g.useMemo)(()=>{let D=n?.mode||l.mode,U=re.length,ge={id:"line",header:()=>g.default.createElement("span",null,"Line"),cell:({row:O})=>{let Y=O.original,me=O.getCanExpand(),ye=O.getIsExpanded(),X=O.depth,Ge=Y.row_type==="subtotal",nt=Y.row_type==="group",gt=Y.row_type==="ratio",be=Y.subtitle||(Ge&&Y.total_pct_of_sales!==null&&Y.total_pct_of_sales!==void 0?`${io(Y.total_pct_of_sales)} of net sales`:"");return g.default.createElement("div",{className:`sm-pnl-line-cell is-depth-${Math.min(X,3)} ${nt?"is-group":""} ${Ge?"is-subtotal":""} ${gt?"is-ratio":""} ${me?"is-expandable":""}`,onClick:me?O.getToggleExpandedHandler():void 0,role:me?"button":void 0,tabIndex:me?0:void 0,onKeyDown:me?pn=>{(pn.key==="Enter"||pn.key===" ")&&(pn.preventDefault(),O.toggleExpanded())}:void 0},X===0&&nt&&g.default.createElement(Av,{icon:Y.icon}),X>0&&me&&g.default.createElement("span",{className:`sm-pnl-tree-chev ${ye?"is-open":""}`,"aria-hidden":"true"},g.default.createElement("svg",{width:"12",height:"12",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"2.3",strokeLinecap:"round",strokeLinejoin:"round"},g.default.createElement("polyline",{points:"9 18 15 12 9 6"}))),g.default.createElement("div",{className:"sm-pnl-line-text"},g.default.createElement("span",{className:"sm-pnl-line-name",title:Y.label},Y.label),be&&g.default.createElement("span",{className:"sm-pnl-line-sub"},be)),X===0&&me&&g.default.createElement("span",{className:`sm-pnl-group-chev ${ye?"is-open":""}`,"aria-hidden":"true"},g.default.createElement("svg",{width:"14",height:"14",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"2.1",strokeLinecap:"round",strokeLinejoin:"round"},g.default.createElement("polyline",{points:"6 9 12 15 18 9"}))))}},le=re.map((O,Y)=>{let me=D==="months"&&Y<U-1&&O.quarter&&re[Y+1]?.quarter!==O.quarter;return{id:`col_${O.key}`,meta:{col:O,isQuarterEnd:me},header:()=>g.default.createElement("div",{className:`sm-pnl-col-hdr ${O.state==="provisional"?"is-provisional":""} ${O.is_elimination?"is-elim":""}`,title:O.full_label||O.label},g.default.createElement("span",{className:"sm-pnl-col-hdr-lbl"},O.label),(O.issue_count||0)>0&&g.default.createElement("span",{className:"sm-pnl-col-warn-dot",title:`${O.issue_count} review item(s) in ${O.full_label||O.label}`,"aria-label":`${O.issue_count} review items`})),cell:({row:ye})=>{let X=ye.original,Ge=X.values?X.values[O.key]:null,nt=Ge==null||!Number.isFinite(Ge),gt=!nt&&Ge<-.005,be=X.row_type==="subtotal",pn=X.row_type==="ratio",Kn=!!(X.is_percent||pn),vl=X.mom_pct?X.mom_pct[O.key]:null,Vm=X.pct_of_sales?X.pct_of_sales[O.key]:null,ba=!nt&&!Kn&&O.state!=="future"?wm(vl,X.positive_is_good!==!1):null,Sa="",oo="";!nt&&!Kn&&b!=="none"&&(b==="pct_sales"?Sa=io(Vm):b==="mom"&&(Sa=Em(vl),ba==="favourable"?oo="is-good":ba==="adverse"&&(oo="is-bad")));let yl=!!(X.drillable&&!nt),Lm=nt?O.state==="future"?`${O.full_label||O.label}: Future / Not closed`:`${O.full_label||O.label}: No activity`:`${X.label} \xB7 ${O.full_label||O.label}: ${Xn(Ge,Te,{scale:"full",isPercent:Kn,withSymbol:!Kn,exact:!0})}${yl?" \u2014 Click to inspect source entries":""}`;return g.default.createElement("div",{className:`sm-pnl-num-cell ${yl?"is-drillable":""} ${gt?"is-neg":""} ${be?"is-subtotal":""} ${O.state==="provisional"?"is-provisional":""} ${O.state==="future"?"is-future":""}`,title:Lm,onClick:yl?()=>ne(X,O):void 0,role:yl?"button":void 0,tabIndex:yl?0:void 0,onKeyDown:yl?so=>{(so.key==="Enter"||so.key===" ")&&(so.preventDefault(),ne(X,O))}:void 0},ba&&g.default.createElement("span",{className:`sm-pnl-tri is-${ba}`,"aria-hidden":"true"}),nt?be&&O.state==="future"?g.default.createElement("span",{className:"sm-pnl-not-closed"},"Not closed"):g.default.createElement("span",{className:"sm-pnl-dash"},"\u2014"):g.default.createElement(g.default.Fragment,null,g.default.createElement("span",{className:"sm-pnl-val-main"},Xn(Ge,Te,{scale:_,isPercent:Kn})),Sa&&g.default.createElement("span",{className:`sm-pnl-val-sub ${oo}`},Sa)))}}}),At={id:"total",header:()=>g.default.createElement("span",null,D==="months"?"YTD":"Total"),cell:({row:O})=>{let Y=O.original,me=Y.total,ye=me==null||!Number.isFinite(me),X=!ye&&me<-.005,Ge=Y.row_type==="subtotal",nt=Y.row_type==="ratio",gt=!!(Y.is_percent||nt),be=!!(Y.drillable&&!ye),pn=!ye&&!gt&&Y.total_pct_of_sales!==null&&Y.total_pct_of_sales!==void 0?`${io(Y.total_pct_of_sales)} sales`:"",Kn=ye?"Not closed":`${Y.label} \xB7 Total: ${Xn(me,Te,{scale:"full",isPercent:gt,withSymbol:!gt,exact:!0})}${be?" \u2014 Click to inspect all source entries":""}`;return g.default.createElement("div",{className:`sm-pnl-num-cell is-total ${be?"is-drillable":""} ${X?"is-neg":""} ${Ge?"is-subtotal":""}`,title:Kn,onClick:be?()=>ne(Y,null):void 0,role:be?"button":void 0,tabIndex:be?0:void 0,onKeyDown:be?vl=>{(vl.key==="Enter"||vl.key===" ")&&(vl.preventDefault(),ne(Y,null))}:void 0},ye?Ge?g.default.createElement("span",{className:"sm-pnl-not-closed"},"Not closed"):g.default.createElement("span",{className:"sm-pnl-dash"},"\u2014"):g.default.createElement(g.default.Fragment,null,g.default.createElement("span",{className:"sm-pnl-val-main"},Xn(me,Te,{scale:_,isPercent:gt,withSymbol:Ge&&!gt})),pn&&g.default.createElement("span",{className:"sm-pnl-val-sub"},pn)))}},Fe={id:"status",header:()=>g.default.createElement("span",null,"Status"),cell:({row:O})=>{let Y=O.original,me=Y.status_badge,ye=Y.status_tone||"neutral";return me?g.default.createElement("span",{className:`sm-pnl-cell-badge is-${ye}`},g.default.createElement("i",{className:"sm-pnl-cell-badge-dot","aria-hidden":"true"}),g.default.createElement("span",null,me)):g.default.createElement("span",{className:"sm-pnl-status-empty"},"\u2014")}};return[ge,...le,At,Fe]},[re,Te,n?.mode,l.mode,_,b,ne]),Gt=Sm({data:$n,columns:et,state:{expanded:hl},onExpandedChange:Q,getSubRows:D=>D.children,getRowId:D=>D.id,getCoreRowModel:ym(),getExpandedRowModel:bm()}),tt=Gt.getRowModel().rows,ya=(0,g.useCallback)(()=>{if(!n||!tt.length)return;let D=n.mode,U=D==="months"?"YTD":"Total",ge=["Line","Type",...re.map(ye=>ye.full_label||ye.label),U,"% of Net Sales","Status","Currency"],le=tt.map(ye=>{let X=ye.original,Ge="  ".repeat(ye.depth),nt=!!(X.is_percent||X.row_type==="ratio"),gt=be=>be==null||!Number.isFinite(be)?"":nt?`${be.toFixed(2)}%`:be.toFixed(2);return[`${Ge}${X.label}`,X.row_type,...re.map(be=>gt(X.values?.[be.key])),gt(X.total),X.total_pct_of_sales!==null&&X.total_pct_of_sales!==void 0?`${X.total_pct_of_sales.toFixed(2)}%`:"",X.status_badge||"",Te.name]}),At="\uFEFF"+[ge,...le].map(ye=>ye.map(Fv).join(",")).join(`\r
`),Fe=new Blob([At],{type:"text/csv;charset=utf-8;"}),O=URL.createObjectURL(Fe),Y=document.createElement("a");Y.href=O;let me=D==="months"?`fy${n.year}`:`${n.date_from||"from"}-to-${n.date_to||"to"}`;Y.download=`somot-pnl-${D}-${me}.csv`,Y.click(),setTimeout(()=>URL.revokeObjectURL(O),1e3)},[n,tt,re,Te.name]),Rm=(0,g.useMemo)(()=>!n||n.mode==="months"?"P&L Outlook":n.consolidate&&(n.company_ids?.length||0)>1?"Consolidated P&L":"Branch P&L Comparison",[n]),Um=(0,g.useMemo)(()=>{if(!n)return"Loading financial outlook\u2026";let D=[];n.mode==="months"?D.push(`FY ${n.year}`):D.push(di(n.date_from,n.date_to)),D.push(_==="k"?`${Te.symbol} thousands`:Te.symbol),n.closed_through&&D.push(`Closed through ${n.closed_through}`);let U=no(n.unit_summary,n.company_ids?.length);return U&&D.push(U),n.consolidate&&(n.company_ids?.length||0)>1&&D.push("Internal trade eliminated"),D.join(" \xB7 ")},[n,_,Te.symbol]),pc=(n?.mode||l.mode)==="units"?124:90;return g.default.createElement("div",{className:"sm-pnl-root","aria-busy":i||a||u},g.default.createElement(Mm,{options:t,data:n,filters:l,loading:i,refreshing:a,previousPageName:s,onToggleSidebar:r,onBack:m,onApplyFilters:v,onRefresh:d,onOpenReviewSales:S,onOpenSourceDetail:x,onOpenIssues:()=>K(!0)}),g.default.createElement("main",{className:"sm-pnl-canvas"},o&&g.default.createElement("div",{className:"sm-pnl-error-banner",role:"alert"},g.default.createElement("div",{className:"sm-pnl-error-copy"},g.default.createElement("svg",{width:"16",height:"16",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"2.1",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"},g.default.createElement("circle",{cx:"12",cy:"12",r:"10"}),g.default.createElement("line",{x1:"12",y1:"8",x2:"12",y2:"12"}),g.default.createElement("line",{x1:"12",y1:"16",x2:"12.01",y2:"16"})),g.default.createElement("span",null,o)),g.default.createElement("button",{type:"button",className:"sm-pnl-btn-brand",onClick:d},"Retry")),g.default.createElement("section",{className:"sm-pnl-card"},(a||u)&&!i&&g.default.createElement("div",{className:"sm-pnl-progress-bar","aria-hidden":"true"}),g.default.createElement("div",{className:"sm-pnl-card-head"},g.default.createElement("div",{className:"sm-pnl-card-title-block"},g.default.createElement("h2",{className:"sm-pnl-card-title"},Rm),g.default.createElement("p",{className:"sm-pnl-card-sub"},Um)),g.default.createElement("div",{className:"sm-pnl-card-tools"},g.default.createElement("div",{className:"sm-pnl-search"},g.default.createElement("svg",{width:"14",height:"14",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"2",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"},g.default.createElement("circle",{cx:"11",cy:"11",r:"8"}),g.default.createElement("line",{x1:"21",y1:"21",x2:"16.65",y2:"16.65"})),g.default.createElement("input",{ref:zt,type:"text",value:w,onChange:D=>p(D.target.value),onKeyDown:D=>{D.key==="Escape"&&(p(""),D.currentTarget.blur())},placeholder:"Search lines","aria-label":"Search P&L lines"}),w?g.default.createElement("button",{type:"button",className:"sm-pnl-search-clear",onClick:()=>p(""),"aria-label":"Clear search"},"\xD7"):g.default.createElement("kbd",{className:"sm-pnl-kbd","aria-hidden":"true"},"/")),g.default.createElement("button",{type:"button",className:`sm-pnl-tool-btn ${f?"is-active":""}`,onClick:()=>h(D=>!D),"aria-pressed":f,title:"Hide lines with zero activity across all columns"},g.default.createElement("svg",{width:"13",height:"13",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"2",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"},g.default.createElement("polygon",{points:"22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"})),g.default.createElement("span",null,"Hide Zero")),g.default.createElement("div",{className:"sm-pnl-mini-seg",role:"group","aria-label":"Cell sub-line metric"},g.default.createElement("button",{type:"button",className:b==="pct_sales"?"is-active":"",onClick:()=>z("pct_sales"),title:"Show % of Net Sales below each value"},"% Sales"),g.default.createElement("button",{type:"button",className:b==="mom"?"is-active":"",onClick:()=>z("mom"),disabled:!fn&&n?.mode==="units",title:"Show month-over-month % change"},"MoM %"),g.default.createElement("button",{type:"button",className:b==="none"?"is-active":"",onClick:()=>z("none"),title:"Show values only"},"None")),g.default.createElement("div",{className:"sm-pnl-mini-seg",role:"group","aria-label":"Number scale"},g.default.createElement("button",{type:"button",className:_==="full"?"is-active":"",onClick:()=>E("full"),title:"Display full currency amounts"},"Full"),g.default.createElement("button",{type:"button",className:_==="k"?"is-active":"",onClick:()=>E("k"),title:"Display amounts in thousands"},"K")),g.default.createElement("button",{type:"button",className:"sm-pnl-tool-btn",onClick:T,disabled:!dn.length,title:Zn?"Collapse all groups":"Expand all groups"},g.default.createElement("svg",{width:"13",height:"13",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"2.1",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"},Zn?g.default.createElement(g.default.Fragment,null,g.default.createElement("polyline",{points:"17 11 12 6 7 11"}),g.default.createElement("polyline",{points:"17 18 12 13 7 18"})):g.default.createElement(g.default.Fragment,null,g.default.createElement("polyline",{points:"7 7 12 12 17 7"}),g.default.createElement("polyline",{points:"7 14 12 19 17 14"}))),g.default.createElement("span",null,Zn?"Collapse":"Expand")),g.default.createElement("button",{type:"button",className:"sm-pnl-tool-btn is-icon",onClick:ya,disabled:!tt.length,title:"Export visible P&L matrix to CSV","aria-label":"Export CSV"},g.default.createElement("svg",{width:"14",height:"14",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"2.1",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"},g.default.createElement("path",{d:"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"}),g.default.createElement("polyline",{points:"7 10 12 15 17 10"}),g.default.createElement("line",{x1:"12",y1:"15",x2:"12",y2:"3"}))))),i&&!n?g.default.createElement("div",{className:"sm-pnl-skeleton","aria-label":"Loading P&L matrix"},g.default.createElement("div",{className:"sm-pnl-sk-chart"},g.default.createElement("div",{className:"sm-pnl-sk-left"},g.default.createElement("span",{className:"sm-pnl-sk-bar is-w60"}),g.default.createElement("span",{className:"sm-pnl-sk-bar is-w40"})),g.default.createElement("div",{className:"sm-pnl-sk-bars"},[58,48,66,72,84,78,64,70,62,76,92,98].map((D,U)=>g.default.createElement("div",{key:U,className:"sm-pnl-sk-col"},g.default.createElement("span",{className:"sm-pnl-sk-pillar",style:{height:`${D}%`}})))),g.default.createElement("div",{className:"sm-pnl-sk-right"},g.default.createElement("span",{className:"sm-pnl-sk-bar is-w70"}),g.default.createElement("span",{className:"sm-pnl-sk-bar is-w90"}))),g.default.createElement("div",{className:"sm-pnl-sk-rows"},[1,2,3,4,5,6,7,8].map(D=>g.default.createElement("div",{key:D,className:`sm-pnl-sk-row ${D===4||D===8?"is-sub":""}`},g.default.createElement("span",{className:"sm-pnl-sk-bar is-name"}),g.default.createElement("span",{className:"sm-pnl-sk-bar is-num"}),g.default.createElement("span",{className:"sm-pnl-sk-bar is-num"}),g.default.createElement("span",{className:"sm-pnl-sk-bar is-num"}),g.default.createElement("span",{className:"sm-pnl-sk-bar is-num"}),g.default.createElement("span",{className:"sm-pnl-sk-bar is-num"}))))):!n||re.length===0?g.default.createElement("div",{className:"sm-pnl-empty"},g.default.createElement("div",{className:"sm-pnl-empty-ico","aria-hidden":"true"},g.default.createElement("svg",{width:"26",height:"26",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"1.7",strokeLinecap:"round",strokeLinejoin:"round"},g.default.createElement("line",{x1:"18",y1:"20",x2:"18",y2:"10"}),g.default.createElement("line",{x1:"12",y1:"20",x2:"12",y2:"4"}),g.default.createElement("line",{x1:"6",y1:"20",x2:"6",y2:"14"}))),g.default.createElement("h3",null,"No P&L data for this selection"),g.default.createElement("p",null,"Try selecting another fiscal year, date range, or business unit scope, then refresh."),g.default.createElement("button",{type:"button",className:"sm-pnl-btn-brand",onClick:d},"Refresh P&L")):g.default.createElement("div",{className:"sm-pnl-scroll"},g.default.createElement("table",{className:"sm-pnl-table"},g.default.createElement("colgroup",null,g.default.createElement("col",{style:{width:"268px",minWidth:"268px"}}),re.map(D=>g.default.createElement("col",{key:D.key,style:{width:`${pc}px`,minWidth:`${pc}px`}})),g.default.createElement("col",{style:{width:"142px",minWidth:"142px"}}),g.default.createElement("col",{style:{width:"98px",minWidth:"98px"}})),g.default.createElement("thead",null,g.default.createElement(Dm,{mode:n.mode,dateFrom:n.date_from,dateTo:n.date_to,currency:Te,scale:_,columns:re,quarters:n.quarters||[],metrics:Ie,selectedMetricKey:A,onSelectMetricKey:F,hoveredColKey:se,onHoverColKey:Me,onBarClick:Ue}),Gt.getHeaderGroups().map(D=>g.default.createElement("tr",{key:D.id,className:"sm-pnl-col-row"},D.headers.map(U=>{let ge=U.column.id,le=U.column.columnDef.meta||{},At=le.col&&se===le.col.key,Fe=["sm-pnl-th",ge==="line"?"sm-pnl-pin-left is-line":"",ge==="total"?"sm-pnl-pin-total is-num":"",ge==="status"?"sm-pnl-pin-status is-status":"",le.col?"is-num":"",le.col?.state==="provisional"?"is-provisional":"",le.isQuarterEnd?"is-q-end":"",At?"is-hovered":""].filter(Boolean).join(" ");return g.default.createElement("th",{key:U.id,scope:"col",className:Fe,onMouseEnter:le.col?()=>Me(le.col.key):void 0,onMouseLeave:le.col?()=>Me(null):void 0},U.isPlaceholder?null:cc(U.column.columnDef.header,U.getContext()))})))),g.default.createElement("tbody",null,tt.length===0?g.default.createElement("tr",{className:"sm-pnl-no-match-row"},g.default.createElement("td",{colSpan:re.length+3},g.default.createElement("div",{className:"sm-pnl-no-match"},g.default.createElement("span",null,"No P&L lines match \u201C",w,"\u201D."),g.default.createElement("button",{type:"button",className:"sm-pnl-link-btn",onClick:()=>{p(""),h(!1)}},"Clear filters")))):tt.map(D=>{let U=D.original,ge=["sm-pnl-tr",`is-${U.row_type}`,`is-depth-${Math.min(D.depth,3)}`,U.code==="net_result"?"is-net-result":""].filter(Boolean).join(" ");return g.default.createElement("tr",{key:D.id,className:ge},D.getVisibleCells().map(le=>{let At=le.column.id,Fe=le.column.columnDef.meta||{},O=Fe.col&&se===Fe.col.key,Y=["sm-pnl-td",At==="line"?"sm-pnl-pin-left is-line":"",At==="total"?"sm-pnl-pin-total is-num":"",At==="status"?"sm-pnl-pin-status is-status":"",Fe.col?"is-num":"",Fe.col?.state==="provisional"?"is-provisional":"",Fe.isQuarterEnd?"is-q-end":"",O?"is-hovered":""].filter(Boolean).join(" ");return g.default.createElement("td",{key:le.id,className:Y},cc(le.column.columnDef.cell,le.getContext()))}))})))),g.default.createElement("footer",{className:"sm-pnl-card-foot"},g.default.createElement("div",{className:"sm-pnl-foot-left"},g.default.createElement("span",null,"Confirmed sales + posted ledger"),g.default.createElement("span",{className:"sm-pnl-foot-sep","aria-hidden":"true"},"\xB7"),g.default.createElement("span",null,"Read-only (no accounting posted)"),g.default.createElement("span",{className:"sm-pnl-foot-sep","aria-hidden":"true"},"\xB7"),g.default.createElement("span",null,"Click any value cell to inspect source entries")),g.default.createElement("div",{className:"sm-pnl-foot-right"},g.default.createElement("span",{className:"sm-pnl-foot-tri-item"},g.default.createElement("i",{className:"sm-pnl-foot-tri is-adverse","aria-hidden":"true"}),g.default.createElement("span",null,"Adverse >5%")),g.default.createElement("span",{className:"sm-pnl-foot-tri-item"},g.default.createElement("i",{className:"sm-pnl-foot-tri is-favourable","aria-hidden":"true"}),g.default.createElement("span",null,"Favourable >5%")),g.default.createElement("span",{className:"sm-pnl-foot-muted"},"MoM delta"))))),g.default.createElement(zm,{open:ke,data:n,onClose:()=>K(!1),onOpenReviewSales:S,onOpenSourceDetail:x}))}var dc=`/* ============================================================================
   So Mot ERP \u2014 ReUI Sales & Margin Outlook P&L Matrix Island
   Harmonized 100% with ReUI Luma Warm-Stone Palette
   ============================================================================ */

.sm-pnl-root {
  font-family: "Nunito", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-weight: 500;
  color: #161816;
  font-variant-numeric: tabular-nums;
  width: 100%;
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  min-height: 100%;
  background: #FCFCFB;
  box-sizing: border-box;
}

.sm-pnl-root *,
.sm-pnl-root *::before,
.sm-pnl-root *::after {
  box-sizing: border-box;
}

.sm-pnl-root button,
.sm-pnl-root input {
  font-family: inherit;
}

.sm-pnl-root button:focus-visible,
.sm-pnl-root input:focus-visible,
.sm-pnl-root [role="button"]:focus-visible {
  outline: 2px solid #009B0F;
  outline-offset: 2px;
}

/* ============================================================================
   Top Command Bar (Matching So Mot ReUI Luma Workspaces \u2014 16px edge padding)
   ============================================================================ */
.sm-pnl-head {
  position: sticky;
  top: 0;
  z-index: 30;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  min-height: 56px;
  padding: 10px 16px;
  background: #FCFCFB;
  border-bottom: 1px solid #EAEAE7;
}

.sm-pnl-head-left,
.sm-pnl-head-right {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.sm-pnl-nav-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 34px;
  min-height: 34px;
  padding: 0 11px;
  border: 0;
  border-radius: 999px;
  background: #F4F4F2;
  color: #161816;
  font-size: 13px;
  font-weight: 800;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease;
}

.sm-pnl-nav-btn:hover {
  background: #EAEAE6;
}

.sm-pnl-sidebar-btn {
  width: 34px;
  min-width: 34px;
  padding: 0;
}

.sm-pnl-back-btn {
  max-width: 170px;
}

.sm-pnl-back-lbl {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}

.sm-pnl-title {
  margin: 0 2px 0 4px;
  font-size: 17px;
  font-weight: 800;
  letter-spacing: -0.015em;
  line-height: 1.2;
  color: #161816;
  white-space: nowrap;
}

/* Status Pill (Ready green / Review Needed amber) */
.sm-pnl-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 11px;
  border-radius: 999px;
  border: 1px solid transparent;
  font-size: 12.5px;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease;
}

.sm-pnl-status-pill.is-ready {
  background: #EAF7EC;
  border-color: #CDEBD1;
  color: #007A0C;
}

.sm-pnl-status-pill.is-ready:hover {
  background: #DEF2E1;
}

.sm-pnl-status-pill.is-review {
  background: #FEF5E7;
  border-color: #F5DCAD;
  color: #9A5B06;
}

.sm-pnl-status-pill.is-review:hover {
  background: #FDECC9;
}

.sm-pnl-status-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  flex-shrink: 0;
}

.sm-pnl-status-pill.is-ready .sm-pnl-status-dot {
  background: #009B0F;
}

.sm-pnl-status-pill.is-review .sm-pnl-status-dot {
  background: #D99B26;
}

/* Segmented Control (By Month | By Branch) */
.sm-pnl-seg {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  height: 34px;
  padding: 3px;
  border-radius: 999px;
  background: #F4F4F2;
}

.sm-pnl-seg button {
  height: 28px;
  padding: 0 10px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: #5C5C57;
  font-size: 12.5px;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease, box-shadow 140ms ease;
}

.sm-pnl-seg button:hover:not(.is-active):not(:disabled) {
  color: #161816;
}

.sm-pnl-seg button.is-active {
  background: #FFFFFF;
  color: #161816;
  box-shadow: 0 1px 2px rgba(22, 24, 22, 0.08);
}

/* Toolbar Control Buttons */
.sm-pnl-ctl-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 34px;
  padding: 0 11px;
  border: 1px solid #E6E6E3;
  border-radius: 999px;
  background: #FFFFFF;
  color: #161816;
  font-size: 12.5px;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease;
}

.sm-pnl-ctl-btn:hover:not(:disabled) {
  background: #F8F8F8;
  border-color: #D6D6D1;
}

.sm-pnl-ctl-btn:disabled {
  opacity: 0.55;
  cursor: default;
}

.sm-pnl-ctl-btn.is-icon {
  width: 34px;
  padding: 0;
}

.sm-pnl-ctl-ellipsis {
  max-width: 150px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sm-pnl-elim-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: #009B0F;
  flex-shrink: 0;
}

.sm-pnl-chev {
  color: #6F6F6B;
  transition: transform 150ms ease;
  flex-shrink: 0;
}

.sm-pnl-chev.is-open {
  transform: rotate(180deg);
}

.sm-pnl-head-sep {
  width: 1px;
  height: 20px;
  background: #E6E6E3;
  margin: 0 2px;
}

.sm-pnl-spin {
  animation: smPnlSpin 0.8s linear infinite;
}

@keyframes smPnlSpin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

/* Popovers (Year, Date Range, Units Multi-Select, Chart Metric) */
.sm-pnl-pop-wrap,
.sm-pnl-metric-dd {
  position: relative;
}

.sm-pnl-popover {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: 60;
  min-width: 210px;
  padding: 8px;
  border-radius: 16px;
  background: #FFFFFF;
  border: 1px solid #E6E6E3;
  box-shadow: 0 12px 30px rgba(22, 24, 22, 0.12), 0 2px 6px rgba(22, 24, 22, 0.05);
}

.sm-pnl-year-pop {
  min-width: 156px;
}

.sm-pnl-date-pop {
  width: 288px;
  padding: 12px;
}

.sm-pnl-unit-pop {
  width: 296px;
  padding: 12px;
}

.sm-pnl-metric-pop {
  left: 0;
  right: auto;
  min-width: 224px;
}

.sm-pnl-pop-label {
  padding: 4px 8px 6px;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: #8A8A85;
}

.sm-pnl-pop-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}

.sm-pnl-pop-head-row .sm-pnl-pop-label {
  padding: 2px 4px;
}

.sm-pnl-pop-quick {
  display: flex;
  gap: 8px;
}

.sm-pnl-pop-quick button {
  padding: 2px 6px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #007A0C;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.sm-pnl-pop-quick button:hover {
  background: #EAF7EC;
}

.sm-pnl-pop-item {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: #161816;
  font-size: 13px;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  transition: background-color 120ms ease;
}

.sm-pnl-pop-item:hover {
  background: #F6F6F4;
}

.sm-pnl-pop-item.is-selected {
  background: #EAF7EC;
  color: #007A0C;
  font-weight: 800;
}

.sm-pnl-pop-divider {
  height: 1px;
  background: #EFEFED;
  margin: 10px 0;
}

.sm-pnl-date-presets {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 6px;
}

.sm-pnl-date-presets button {
  height: 30px;
  padding: 0 8px;
  border: 1px solid #EAEAE7;
  border-radius: 8px;
  background: #F8F8F8;
  color: #161816;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.sm-pnl-date-presets button:hover {
  background: #EFEFED;
}

.sm-pnl-date-fields {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}

.sm-pnl-date-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.sm-pnl-date-field span {
  font-size: 11.5px;
  font-weight: 700;
  color: #6F6F6B;
}

.sm-pnl-date-field input {
  width: 100%;
  height: 34px;
  padding: 0 8px;
  border: 1px solid #E2E2DE;
  border-radius: 9px;
  background: #FFFFFF;
  color: #161816;
  font-size: 12.5px;
  font-weight: 600;
}

.sm-pnl-unit-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 228px;
  overflow-y: auto;
  padding-right: 2px;
}

.sm-pnl-unit-opt {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  border-radius: 9px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  color: #161816;
  user-select: none;
  transition: background-color 120ms ease;
}

.sm-pnl-unit-opt:hover {
  background: #F6F6F4;
}

.sm-pnl-unit-opt.is-child {
  padding-left: 22px;
}

.sm-pnl-unit-opt input[type="checkbox"] {
  width: 15px;
  height: 15px;
  accent-color: #009B0F;
  margin: 0;
  flex-shrink: 0;
  cursor: pointer;
}

.sm-pnl-unit-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sm-pnl-unit-tag {
  font-size: 10.5px;
  font-weight: 800;
  padding: 2px 6px;
  border-radius: 999px;
  background: #F2F2EE;
  color: #6F6F6B;
}

.sm-pnl-switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 4px 4px 2px;
  cursor: pointer;
}

.sm-pnl-switch-copy {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.sm-pnl-switch-title {
  font-size: 13px;
  font-weight: 700;
  color: #161816;
}

.sm-pnl-switch-sub {
  font-size: 11.5px;
  color: #6F6F6B;
}

.sm-pnl-switch {
  position: relative;
  width: 38px;
  height: 22px;
  border-radius: 999px;
  border: 0;
  padding: 2px;
  background: #D7D7D2;
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 150ms ease;
}

.sm-pnl-switch.is-on {
  background: #009B0F;
}

.sm-pnl-switch-thumb {
  display: block;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  background: #FFFFFF;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.16);
  transform: translateX(0);
  transition: transform 150ms ease;
}

.sm-pnl-switch.is-on .sm-pnl-switch-thumb {
  transform: translateX(16px);
}

.sm-pnl-pop-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 12px;
}

.sm-pnl-btn-ghost {
  height: 32px;
  padding: 0 12px;
  border: 1px solid #E6E6E3;
  border-radius: 999px;
  background: #FFFFFF;
  color: #161816;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
}

.sm-pnl-btn-ghost:hover {
  background: #F4F4F2;
}

.sm-pnl-btn-brand {
  height: 32px;
  padding: 0 14px;
  border: 0;
  border-radius: 999px;
  background: #009B0F;
  color: #FFFFFF;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
  transition: background-color 140ms ease;
}

.sm-pnl-btn-brand:hover:not(:disabled) {
  background: #00820D;
}

.sm-pnl-btn-brand:disabled {
  opacity: 0.48;
  cursor: default;
}

/* ============================================================================
   Main Canvas & Single Unified 24px ReUI White Frame Card
   ============================================================================ */
.sm-pnl-canvas {
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  background: #FCFCFB;
  min-width: 0;
}

.sm-pnl-error-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 16px;
  background: #FDF0F1;
  border: 1px solid #F4CDD1;
  color: #A62634;
  font-size: 13.5px;
  font-weight: 700;
}

.sm-pnl-error-copy {
  display: flex;
  align-items: center;
  gap: 9px;
}

.sm-pnl-card {
  position: relative;
  display: flex;
  flex-direction: column;
  background: #FFFFFF;
  border: 1px solid #E6E6E3;
  border-radius: 24px;
  overflow: hidden;
  box-shadow: 0 1px 2px rgba(22, 24, 22, 0.03);
}

/* Subtle Refresh / Drilldown Progress Line */
.sm-pnl-progress-bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2.5px;
  z-index: 40;
  background: #EAF7EC;
  overflow: hidden;
}

.sm-pnl-progress-bar::after {
  content: "";
  position: absolute;
  top: 0;
  left: -35%;
  width: 35%;
  height: 100%;
  background: #009B0F;
  border-radius: 999px;
  animation: smPnlSlide 1.1s ease-in-out infinite;
}

@keyframes smPnlSlide {
  0% { left: -35%; }
  100% { left: 100%; }
}

/* Unified Card Header */
.sm-pnl-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 16px 20px;
  border-bottom: 1px solid #EFEFED;
  background: #FFFFFF;
}

.sm-pnl-card-title-block {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.sm-pnl-card-title {
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  letter-spacing: -0.015em;
  color: #161816;
  line-height: 1.25;
}

.sm-pnl-card-sub {
  margin: 0;
  font-size: 12.5px;
  font-weight: 600;
  color: #6F6F6B;
  line-height: 1.3;
}

.sm-pnl-card-tools {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

/* Search Input with / badge */
.sm-pnl-search {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 32px;
  width: 196px;
  padding: 0 9px;
  border: 1px solid #E6E6E3;
  border-radius: 10px;
  background: #FCFCFB;
  color: #8A8A85;
  transition: border-color 140ms ease, background-color 140ms ease;
}

.sm-pnl-search:focus-within {
  border-color: #009B0F;
  background: #FFFFFF;
}

.sm-pnl-search input {
  width: 100%;
  min-width: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: #161816;
  font-size: 12.5px;
  font-weight: 600;
}

.sm-pnl-search input::placeholder {
  color: #9A9A94;
}

.sm-pnl-kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  border: 1px solid #E2E2DE;
  border-radius: 5px;
  background: #FFFFFF;
  color: #8A8A85;
  font-family: inherit;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
}

.sm-pnl-search-clear {
  border: 0;
  background: transparent;
  color: #6F6F6B;
  font-size: 15px;
  line-height: 1;
  padding: 0 2px;
  cursor: pointer;
}

.sm-pnl-search-clear:hover {
  color: #161816;
}

/* Tool Buttons & Mini Segmented Controls */
.sm-pnl-tool-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 32px;
  padding: 0 10px;
  border: 1px solid #E6E6E3;
  border-radius: 10px;
  background: #FFFFFF;
  color: #4E4E4A;
  font-size: 12.5px;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
}

.sm-pnl-tool-btn:hover:not(:disabled) {
  background: #F8F8F8;
  color: #161816;
  border-color: #D6D6D1;
}

.sm-pnl-tool-btn.is-active {
  background: #EAF7EC;
  border-color: #BDE4C3;
  color: #007A0C;
}

.sm-pnl-tool-btn.is-icon {
  width: 32px;
  padding: 0;
}

.sm-pnl-tool-btn:disabled {
  opacity: 0.45;
  cursor: default;
}

.sm-pnl-mini-seg {
  display: inline-flex;
  align-items: center;
  height: 32px;
  padding: 2px;
  border: 1px solid #E6E6E3;
  border-radius: 10px;
  background: #F8F8F8;
}

.sm-pnl-mini-seg button {
  height: 26px;
  padding: 0 8px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: #6F6F6B;
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease, box-shadow 120ms ease;
}

.sm-pnl-mini-seg button:hover:not(.is-active):not(:disabled) {
  color: #161816;
}

.sm-pnl-mini-seg button.is-active {
  background: #FFFFFF;
  color: #161816;
  box-shadow: 0 1px 2px rgba(22, 24, 22, 0.08);
}

.sm-pnl-mini-seg button:disabled {
  opacity: 0.4;
  cursor: default;
}

/* ============================================================================
   Unified Scrollable Table (Aligned Bar Strip + TanStack Tree Grid)
   ============================================================================ */
.sm-pnl-scroll {
  width: 100%;
  overflow-x: auto;
  overflow-y: visible;
  -webkit-overflow-scrolling: touch;
}

.sm-pnl-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  table-layout: fixed;
  background: #FFFFFF;
}

/* Sticky Pinned Left & Right Columns */
.sm-pnl-pin-left {
  position: sticky;
  left: 0;
  z-index: 12;
  background: #FFFFFF;
  border-right: 1px solid #E6E6E3;
  box-shadow: 6px 0 12px -10px rgba(22, 24, 22, 0.14);
}

.sm-pnl-pin-right-span {
  position: sticky;
  right: 0;
  z-index: 12;
  background: #FFFFFF;
  border-left: 1px solid #E6E6E3;
  box-shadow: -6px 0 12px -10px rgba(22, 24, 22, 0.14);
}

.sm-pnl-pin-total {
  position: sticky;
  right: 98px;
  z-index: 10;
  background: #FFFFFF;
  border-left: 1px solid #E6E6E3;
  box-shadow: -6px 0 12px -10px rgba(22, 24, 22, 0.14);
}

.sm-pnl-pin-status {
  position: sticky;
  right: 0;
  z-index: 11;
  background: #FFFFFF;
  border-left: 1px solid #EFEFED;
}

/* ============================================================================
   ReUI Signature Aligned Bar-Chart Strip (thead rows 1 & 2)
   ============================================================================ */
.sm-pnl-chart-top th {
  height: 40px;
  padding: 0 12px;
  background: #FCFCFB;
  border-bottom: 1px solid #EFEFED;
  font-size: 12.5px;
  font-weight: 700;
  color: #161816;
  vertical-align: middle;
}

.sm-pnl-chart-metric-th {
  padding: 0 12px !important;
  text-align: left;
  z-index: 18 !important;
  background: #FCFCFB;
}

.sm-pnl-metric-trigger {
  width: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: 30px;
  padding: 0 8px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: #161816;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  transition: background-color 120ms ease;
}

.sm-pnl-metric-trigger:hover:not(:disabled) {
  background: #EFEFED;
}

.sm-pnl-metric-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sm-pnl-q-th {
  text-align: center;
  border-right: 1px solid #EFEFED;
  white-space: nowrap;
}

.sm-pnl-q-th:last-of-type {
  border-right: 0;
}

.sm-pnl-q-th.is-provisional {
  background: #FEFBF4;
}

.sm-pnl-q-label {
  font-weight: 800;
  color: #161816;
  margin-right: 6px;
}

.sm-pnl-q-state {
  font-size: 11.5px;
  font-weight: 600;
  color: #8A8A85;
}

.sm-pnl-q-state.is-provisional {
  color: #B47214;
  font-weight: 700;
}

.sm-pnl-q-state.is-closed {
  color: #6F6F6B;
}

.sm-pnl-summary-th {
  text-align: left;
  background: #FCFCFB !important;
  z-index: 16 !important;
}

.sm-pnl-summary-th span:first-child {
  font-size: 12.5px;
  font-weight: 800;
  color: #161816;
}

.sm-pnl-summary-sub {
  float: right;
  font-size: 11.5px;
  font-weight: 600;
  color: #8A8A85;
}

/* Chart Strip Row 2 (Aligned Bars) */
.sm-pnl-chart-strip td {
  height: 126px;
  padding: 0;
  background: #FFFFFF;
  border-bottom: 1px solid #E6E6E3;
  vertical-align: middle;
}

.sm-pnl-chart-legend-td {
  padding: 12px 16px !important;
  vertical-align: middle;
}

.sm-pnl-chart-legend {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: center;
  gap: 8px;
}

.sm-pnl-leg-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 11.5px;
  font-weight: 600;
  color: #6F6F6B;
}

.sm-pnl-leg-pill {
  display: inline-block;
  width: 5px;
  height: 12px;
  border-radius: 999px;
}

.sm-pnl-leg-pill.is-closed { background: #009B0F; }
.sm-pnl-leg-pill.is-provisional { background: #D99B26; }
.sm-pnl-leg-pill.is-negative { background: #C93545; }

.sm-pnl-leg-scale {
  margin-top: 4px;
  padding: 2px 7px;
  border-radius: 999px;
  background: #F4F4F2;
  font-size: 10.5px;
  font-weight: 700;
  color: #6F6F6B;
}

.sm-pnl-bar-td {
  position: relative;
  padding: 4px 2px !important;
  cursor: pointer;
  transition: background-color 120ms ease;
}

.sm-pnl-bar-td.is-provisional {
  background: #FFFDF8;
}

.sm-pnl-bar-td.is-hovered {
  background: rgba(0, 155, 15, 0.045) !important;
}

.sm-pnl-bar-td.is-q-end {
  border-right: 1px solid #EFEFED;
}

.sm-pnl-bar-stage {
  position: relative;
  width: 100%;
  height: 112px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.sm-pnl-bar-svg {
  width: 100%;
  max-width: 54px;
  height: 112px;
  display: block;
}

/* Floating Bar Hover Tooltip */
.sm-pnl-bar-tip {
  position: absolute;
  top: 4px;
  z-index: 35;
  min-width: 146px;
  padding: 8px 10px;
  border-radius: 11px;
  background: #161816;
  color: #FFFFFF;
  box-shadow: 0 10px 24px rgba(22, 24, 22, 0.22);
  pointer-events: none;
  white-space: nowrap;
}

.sm-pnl-bar-tip.is-center {
  left: 50%;
  transform: translateX(-50%);
}

.sm-pnl-bar-tip.is-left {
  left: 4px;
}

.sm-pnl-bar-tip.is-right {
  right: 4px;
}

.sm-pnl-bar-tip-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  margin-bottom: 3px;
}

.sm-pnl-bar-tip-head strong {
  font-weight: 800;
  color: #FFFFFF;
}

.sm-pnl-bar-tip-st {
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  color: #E6E6E3;
}

.sm-pnl-bar-tip-st.is-closed {
  background: rgba(0, 155, 15, 0.28);
  color: #8CF096;
}

.sm-pnl-bar-tip-st.is-provisional {
  background: rgba(217, 155, 38, 0.28);
  color: #FBD38D;
}

.sm-pnl-bar-tip-val {
  font-size: 13.5px;
  font-weight: 800;
  color: #FFFFFF;
}

.sm-pnl-bar-tip-val.is-neg {
  color: #FCA5A5;
}

/* Right Sticky Summary Cell (Total + Margin % + Gauge) */
.sm-pnl-summary-td {
  padding: 12px 16px !important;
  vertical-align: middle;
}

.sm-pnl-summary-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.sm-pnl-summary-metric {
  font-size: 11.5px;
  font-weight: 700;
  color: #6F6F6B;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sm-pnl-summary-val-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.sm-pnl-summary-total {
  font-size: 20px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: #161816;
  line-height: 1.1;
}

.sm-pnl-summary-total.is-neg {
  color: #C93545;
}

.sm-pnl-summary-pct {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 800;
  line-height: 1.2;
}

.sm-pnl-summary-pct.is-pos {
  background: #EAF7EC;
  color: #007A0C;
}

.sm-pnl-summary-pct.is-cost {
  background: #F4F4F2;
  color: #4E4E4A;
}

.sm-pnl-summary-pct.is-neg {
  background: #FDF0F1;
  color: #C93545;
}

.sm-pnl-gauge-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 2px;
}

.sm-pnl-gauge-track {
  position: relative;
  height: 7px;
  border-radius: 999px;
  background: #EFEFED;
  overflow: visible;
}

.sm-pnl-gauge-fill {
  position: absolute;
  top: 0;
  bottom: 0;
  border-radius: 999px;
}

.sm-pnl-gauge-fill.is-positive {
  background: linear-gradient(90deg, #4DC659 0%, #009B0F 100%);
}

.sm-pnl-gauge-fill.is-cost {
  background: linear-gradient(90deg, #B8B8B2 0%, #6F6F6B 100%);
}

.sm-pnl-gauge-fill.is-negative {
  background: linear-gradient(90deg, #E25B69 0%, #C93545 100%);
}

.sm-pnl-gauge-needle {
  position: absolute;
  top: -3px;
  width: 2.5px;
  height: 13px;
  border-radius: 999px;
  background: #161816;
  transform: translateX(-50%);
}

.sm-pnl-gauge-ticks {
  display: flex;
  justify-content: space-between;
  font-size: 10px;
  font-weight: 700;
  color: #9A9A94;
}

.sm-pnl-summary-muted {
  font-size: 11.5px;
  color: #8A8A85;
}

/* ============================================================================
   Column Header Row (Line | Jan..Dec | YTD | Status)
   ============================================================================ */
.sm-pnl-col-row th {
  height: 36px;
  padding: 0 10px;
  background: #F8F8F8;
  border-bottom: 1px solid #E6E6E3;
  font-size: 12px;
  font-weight: 800;
  color: #4E4E4A;
  vertical-align: middle;
  white-space: nowrap;
}

.sm-pnl-col-row th.sm-pnl-pin-left {
  padding-left: 18px;
  text-align: left;
  background: #F8F8F8;
}

.sm-pnl-col-row th.is-num {
  text-align: right;
}

.sm-pnl-col-row th.sm-pnl-pin-total {
  padding-right: 14px;
  background: #F8F8F8;
  color: #161816;
}

.sm-pnl-col-row th.sm-pnl-pin-status {
  text-align: center;
  background: #F8F8F8;
}

.sm-pnl-col-row th.is-provisional {
  color: #9A5B06;
  background: #FEF9EE;
}

.sm-pnl-col-row th.is-q-end {
  border-right: 1px solid #E6E6E3;
}

.sm-pnl-col-row th.is-hovered {
  background: #EEF6EF !important;
  color: #007A0C;
}

.sm-pnl-col-hdr {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 5px;
  max-width: 100%;
}

.sm-pnl-col-hdr-lbl {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sm-pnl-col-hdr.is-elim {
  font-style: italic;
  color: #6F6F6B;
}

.sm-pnl-col-warn-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: #D99B26;
  flex-shrink: 0;
}

/* ============================================================================
   TanStack Tree Matrix Rows & Cells
   ============================================================================ */
.sm-pnl-tr td {
  padding: 0;
  border-bottom: 1px solid #EFEFED;
  background: #FFFFFF;
  vertical-align: middle;
  transition: background-color 100ms ease;
}

.sm-pnl-tr:hover td {
  background: #FAFBF9;
}

.sm-pnl-tr:hover td.sm-pnl-pin-left,
.sm-pnl-tr:hover td.sm-pnl-pin-total,
.sm-pnl-tr:hover td.sm-pnl-pin-status {
  background: #FAFBF9;
}

.sm-pnl-td.is-q-end {
  border-right: 1px solid #EFEFED;
}

.sm-pnl-td.is-provisional {
  background: #FFFDF8;
}

.sm-pnl-td.is-hovered {
  background: rgba(0, 155, 15, 0.035) !important;
}

/* Highlighted Subtotal Rows (GROSS MARGIN, EBIT, NET RESULT) */
.sm-pnl-tr.is-subtotal td {
  background: #F8F8F7;
  border-top: 1.5px solid #E2E2DE;
  border-bottom: 1px solid #E2E2DE;
}

.sm-pnl-tr.is-subtotal td.sm-pnl-pin-left,
.sm-pnl-tr.is-subtotal td.sm-pnl-pin-total,
.sm-pnl-tr.is-subtotal td.sm-pnl-pin-status {
  background: #F8F8F7;
}

.sm-pnl-tr.is-subtotal:hover td,
.sm-pnl-tr.is-subtotal:hover td.sm-pnl-pin-left,
.sm-pnl-tr.is-subtotal:hover td.sm-pnl-pin-total,
.sm-pnl-tr.is-subtotal:hover td.sm-pnl-pin-status {
  background: #F3F4F1;
}

.sm-pnl-tr.is-net-result td {
  background: #F3F7F3;
  border-top: 1.5px solid #D3E4D5;
  border-bottom: 1.5px solid #D3E4D5;
}

.sm-pnl-tr.is-net-result td.sm-pnl-pin-left,
.sm-pnl-tr.is-net-result td.sm-pnl-pin-total,
.sm-pnl-tr.is-net-result td.sm-pnl-pin-status {
  background: #F3F7F3;
}

/* Ratio Rows */
.sm-pnl-tr.is-ratio td,
.sm-pnl-tr.is-ratio td.sm-pnl-pin-left,
.sm-pnl-tr.is-ratio td.sm-pnl-pin-total,
.sm-pnl-tr.is-ratio td.sm-pnl-pin-status {
  background: #FCFCFB;
}

/* Left Pinned Line Cell */
.sm-pnl-line-cell {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  padding: 8px 14px 8px 16px;
}

.sm-pnl-line-cell.is-expandable {
  cursor: pointer;
  user-select: none;
}

.sm-pnl-line-cell.is-depth-1 {
  min-height: 42px;
  padding-left: 44px;
}

.sm-pnl-line-cell.is-depth-2 {
  min-height: 38px;
  padding-left: 64px;
}

.sm-pnl-line-cell.is-depth-3 {
  min-height: 36px;
  padding-left: 80px;
}

.sm-pnl-line-cell.is-subtotal {
  min-height: 52px;
  padding-left: 16px;
}

.sm-pnl-line-cell.is-ratio {
  min-height: 36px;
  padding-left: 16px;
}

/* Category Icon Badges */
.sm-pnl-row-ico {
  width: 28px;
  height: 28px;
  border-radius: 9px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.sm-pnl-row-ico.is-sales {
  background: #EAF7EC;
  color: #00820D;
}

.sm-pnl-row-ico.is-cogs {
  background: #F4F4F2;
  color: #4E4E4A;
}

.sm-pnl-row-ico.is-opex {
  background: #FEF5E7;
  color: #B47214;
}

.sm-pnl-row-ico.is-supplies {
  background: #EEF4FA;
  color: #2B5E8E;
}

.sm-pnl-row-ico.is-other {
  background: #F4F4F2;
  color: #6F6F6B;
}

.sm-pnl-line-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.sm-pnl-line-name {
  font-size: 13px;
  font-weight: 600;
  color: #161816;
  line-height: 1.25;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sm-pnl-line-cell.is-group .sm-pnl-line-name {
  font-size: 13.5px;
  font-weight: 800;
}

.sm-pnl-line-cell.is-subtotal .sm-pnl-line-name {
  font-size: 12.5px;
  font-weight: 900;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  color: #161816;
}

.sm-pnl-line-cell.is-ratio .sm-pnl-line-name {
  font-size: 12px;
  font-weight: 700;
  color: #6F6F6B;
}

.sm-pnl-line-sub {
  font-size: 11px;
  font-weight: 600;
  color: #8A8A85;
  line-height: 1.2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sm-pnl-group-chev {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  color: #8A8A85;
  flex-shrink: 0;
  transition: transform 150ms ease, background-color 120ms ease, color 120ms ease;
}

.sm-pnl-line-cell.is-expandable:hover .sm-pnl-group-chev {
  background: #EFEFED;
  color: #161816;
}

.sm-pnl-group-chev.is-open {
  transform: rotate(180deg);
}

.sm-pnl-tree-chev {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  margin-left: -20px;
  color: #8A8A85;
  flex-shrink: 0;
  transition: transform 150ms ease;
}

.sm-pnl-tree-chev.is-open {
  transform: rotate(90deg);
  color: #161816;
}

/* Numeric Value Cells */
.sm-pnl-num-cell {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: center;
  min-height: 44px;
  padding: 6px 10px;
  text-align: right;
  transition: background-color 120ms ease;
}

.sm-pnl-tr.is-depth-1 .sm-pnl-num-cell {
  min-height: 42px;
}

.sm-pnl-tr.is-depth-2 .sm-pnl-num-cell {
  min-height: 38px;
}

.sm-pnl-tr.is-subtotal .sm-pnl-num-cell {
  min-height: 52px;
}

.sm-pnl-tr.is-ratio .sm-pnl-num-cell {
  min-height: 36px;
}

.sm-pnl-num-cell.is-total {
  padding-right: 14px;
}

.sm-pnl-num-cell.is-drillable {
  cursor: pointer;
}

.sm-pnl-num-cell.is-drillable:hover {
  background: rgba(0, 155, 15, 0.08);
}

.sm-pnl-val-main {
  font-size: 13px;
  font-weight: 600;
  color: #161816;
  line-height: 1.25;
  white-space: nowrap;
}

.sm-pnl-tr.is-group .sm-pnl-val-main,
.sm-pnl-tr.is-subtotal .sm-pnl-val-main,
.sm-pnl-num-cell.is-total .sm-pnl-val-main {
  font-weight: 800;
}

.sm-pnl-tr.is-ratio .sm-pnl-val-main {
  font-size: 12px;
  font-weight: 700;
  color: #5C5C57;
}

.sm-pnl-num-cell.is-provisional .sm-pnl-val-main {
  color: #9A5B06;
}

.sm-pnl-num-cell.is-neg .sm-pnl-val-main {
  color: #6F6F6B;
}

.sm-pnl-num-cell.is-subtotal.is-neg .sm-pnl-val-main,
.sm-pnl-tr.is-net-result .sm-pnl-num-cell.is-neg .sm-pnl-val-main {
  color: #C93545;
}

.sm-pnl-val-sub {
  font-size: 11px;
  font-weight: 600;
  color: #8A8A85;
  line-height: 1.15;
  margin-top: 2px;
  white-space: nowrap;
}

.sm-pnl-val-sub.is-good {
  color: #00820D;
  font-weight: 700;
}

.sm-pnl-val-sub.is-bad {
  color: #C93545;
  font-weight: 700;
}

.sm-pnl-dash {
  color: #C4C4BE;
  font-size: 13px;
  font-weight: 600;
}

.sm-pnl-not-closed {
  display: inline-block;
  padding: 2px 6px;
  border-radius: 999px;
  background: #EFEFED;
  color: #8A8A85;
  font-size: 10px;
  font-weight: 700;
  white-space: nowrap;
}

/* ReUI Signature 5px Top-Right Corner Variance Triangles */
.sm-pnl-tri {
  position: absolute;
  top: 2px;
  right: 2px;
  width: 0;
  height: 0;
  border-top: 6px solid transparent;
  border-left: 6px solid transparent;
  pointer-events: none;
}

.sm-pnl-tri.is-favourable {
  border-top-color: #009B0F;
}

.sm-pnl-tri.is-adverse {
  border-top-color: #C93545;
}

/* Status Column Pill */
.sm-pnl-td.is-status {
  text-align: center;
  padding: 0 8px;
}

.sm-pnl-cell-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  line-height: 1.1;
  white-space: nowrap;
}

.sm-pnl-cell-badge-dot {
  width: 5px;
  height: 5px;
  border-radius: 999px;
  flex-shrink: 0;
}

.sm-pnl-cell-badge.is-success {
  background: #EAF7EC;
  color: #007A0C;
}
.sm-pnl-cell-badge.is-success .sm-pnl-cell-badge-dot { background: #009B0F; }

.sm-pnl-cell-badge.is-warning {
  background: #FEF5E7;
  color: #9A5B06;
}
.sm-pnl-cell-badge.is-warning .sm-pnl-cell-badge-dot { background: #D99B26; }

.sm-pnl-cell-badge.is-danger {
  background: #FDF0F1;
  color: #A62634;
}
.sm-pnl-cell-badge.is-danger .sm-pnl-cell-badge-dot { background: #C93545; }

.sm-pnl-cell-badge.is-neutral {
  background: #F4F4F2;
  color: #6F6F6B;
}
.sm-pnl-cell-badge.is-neutral .sm-pnl-cell-badge-dot { background: #9A9A94; }

.sm-pnl-status-empty {
  color: #C4C4BE;
  font-size: 12px;
}

/* ============================================================================
   Bottom Legend Footer
   ============================================================================ */
.sm-pnl-card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 11px 20px;
  background: #FCFCFB;
  border-top: 1px solid #EFEFED;
  font-size: 12px;
  font-weight: 600;
  color: #6F6F6B;
}

.sm-pnl-foot-left,
.sm-pnl-foot-right {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.sm-pnl-foot-sep {
  color: #C4C4BE;
}

.sm-pnl-foot-tri-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #4E4E4A;
}

.sm-pnl-foot-tri {
  display: inline-block;
  width: 0;
  height: 0;
  border-top: 7px solid transparent;
  border-left: 7px solid transparent;
}

.sm-pnl-foot-tri.is-adverse { border-top-color: #C93545; }
.sm-pnl-foot-tri.is-favourable { border-top-color: #009B0F; }

.sm-pnl-foot-muted {
  color: #8A8A85;
  padding-left: 4px;
}

/* ============================================================================
   Skeleton, Empty & No-Match States
   ============================================================================ */
.sm-pnl-skeleton {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.sm-pnl-sk-chart {
  display: grid;
  grid-template-columns: 220px 1fr 200px;
  gap: 20px;
  align-items: flex-end;
  padding-bottom: 18px;
  border-bottom: 1px solid #EFEFED;
}

.sm-pnl-sk-left,
.sm-pnl-sk-right {
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-self: center;
}

.sm-pnl-sk-bars {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 10px;
  height: 112px;
  align-items: flex-end;
}

.sm-pnl-sk-col {
  height: 100%;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.sm-pnl-sk-pillar {
  width: 14px;
  border-radius: 5px;
  background: linear-gradient(90deg, #F2F2EE 25%, #E7E7E2 50%, #F2F2EE 75%);
  background-size: 200% 100%;
  animation: smPnlShimmer 1.4s ease-in-out infinite;
}

.sm-pnl-sk-rows {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.sm-pnl-sk-row {
  display: grid;
  grid-template-columns: 220px repeat(5, 1fr);
  gap: 16px;
  align-items: center;
  padding: 8px 4px;
  border-radius: 8px;
}

.sm-pnl-sk-row.is-sub {
  background: #F8F8F7;
  padding: 12px 8px;
}

.sm-pnl-sk-bar {
  display: block;
  height: 12px;
  border-radius: 999px;
  background: linear-gradient(90deg, #F2F2EE 25%, #E7E7E2 50%, #F2F2EE 75%);
  background-size: 200% 100%;
  animation: smPnlShimmer 1.4s ease-in-out infinite;
}

.sm-pnl-sk-bar.is-w40 { width: 40%; }
.sm-pnl-sk-bar.is-w60 { width: 60%; }
.sm-pnl-sk-bar.is-w70 { width: 70%; height: 18px; }
.sm-pnl-sk-bar.is-w90 { width: 90%; }
.sm-pnl-sk-bar.is-name { width: 72%; }
.sm-pnl-sk-bar.is-num { width: 58%; margin-left: auto; }

@keyframes smPnlShimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

.sm-pnl-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 10px;
  padding: 64px 24px;
}

.sm-pnl-empty-ico {
  width: 52px;
  height: 52px;
  border-radius: 16px;
  background: #F4F4F2;
  color: #6F6F6B;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.sm-pnl-empty h3 {
  margin: 4px 0 0;
  font-size: 16px;
  font-weight: 800;
  color: #161816;
}

.sm-pnl-empty p {
  margin: 0 0 6px;
  max-width: 380px;
  font-size: 13px;
  color: #6F6F6B;
}

.sm-pnl-no-match {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 36px 20px;
  font-size: 13.5px;
  color: #6F6F6B;
}

.sm-pnl-link-btn {
  border: 0;
  background: transparent;
  color: #009B0F;
  font-size: 13.5px;
  font-weight: 800;
  cursor: pointer;
}

.sm-pnl-link-btn:hover {
  text-decoration: underline;
}

/* ============================================================================
   Issues / Review Notes Modal
   ============================================================================ */
.sm-pnl-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1050;
  background: rgba(22, 24, 22, 0.36);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.sm-pnl-modal {
  width: 100%;
  max-width: 560px;
  max-height: 85vh;
  display: flex;
  flex-direction: column;
  background: #FFFFFF;
  border: 1px solid #E6E6E3;
  border-radius: 22px;
  box-shadow: 0 24px 56px rgba(22, 24, 22, 0.18);
  overflow: hidden;
}

.sm-pnl-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 20px;
  border-bottom: 1px solid #EFEFED;
}

.sm-pnl-modal-title-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
}

.sm-pnl-modal-title-wrap h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  color: #161816;
}

.sm-pnl-modal-close {
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 999px;
  background: #F4F4F2;
  color: #4E4E4A;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.sm-pnl-modal-close:hover {
  background: #EAEAE6;
  color: #161816;
}

.sm-pnl-modal-body {
  padding: 18px 20px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.sm-pnl-modal-meta {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  padding: 12px 14px;
  border-radius: 14px;
  background: #F8F8F8;
  border: 1px solid #EFEFED;
}

.sm-pnl-modal-meta span {
  display: block;
  font-size: 11px;
  font-weight: 700;
  color: #8A8A85;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.sm-pnl-modal-meta strong {
  display: block;
  margin-top: 2px;
  font-size: 13.5px;
  font-weight: 800;
  color: #161816;
}

.sm-pnl-modal-section h3 {
  margin: 0 0 8px;
  font-size: 12.5px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: #6F6F6B;
}

.sm-pnl-issue-list,
.sm-pnl-note-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sm-pnl-issue-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  background: #FEF5E7;
  border: 1px solid #F5DCAD;
  color: #7C4A05;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
}

.sm-pnl-issue-badge {
  width: 18px;
  height: 18px;
  border-radius: 999px;
  background: #D99B26;
  color: #FFFFFF;
  font-size: 11.5px;
  font-weight: 900;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 1px;
}

.sm-pnl-note-list li {
  padding: 9px 12px;
  border-radius: 11px;
  background: #F8F8F8;
  border: 1px solid #EFEFED;
  color: #4E4E4A;
  font-size: 13px;
  line-height: 1.4;
}

.sm-pnl-modal-ok {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 12px;
  background: #EAF7EC;
  border: 1px solid #CDEBD1;
  color: #007A0C;
  font-size: 13px;
  font-weight: 700;
}

.sm-pnl-modal-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid #EFEFED;
  background: #FCFCFB;
}

.sm-pnl-modal-foot-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* ============================================================================
   Mobile-Only Scoped Polish (< 768px) \u2014 Preserving Desktop Behavior
   ============================================================================ */
@media (max-width: 767px) {
  .sm-pnl-head {
    padding: 10px 12px;
  }

  .sm-pnl-canvas {
    padding: 12px;
  }

  .sm-pnl-card {
    border-radius: 18px;
  }

  .sm-pnl-card-head {
    padding: 14px;
  }

  .sm-pnl-search {
    width: 100%;
  }

  .sm-pnl-pin-left {
    position: static;
    box-shadow: none;
  }

  .sm-pnl-pin-right-span,
  .sm-pnl-pin-total,
  .sm-pnl-pin-status {
    position: static;
    box-shadow: none;
  }

  .sm-pnl-sk-chart {
    grid-template-columns: 1fr;
  }

  .sm-pnl-modal-meta {
    grid-template-columns: 1fr;
  }
}
`;var uo=new WeakMap,Om="somot-pnl-matrix-island-css";function Ov(){let e=document.getElementById(Om);e||(e=document.createElement("style"),e.id=Om,document.head.appendChild(e)),e.textContent!==dc&&(e.textContent=dc)}function Bv(e,t){Ov();let n=uo.get(e);n||(n=(0,Hm.createRoot)(e),uo.set(e,n)),n.render(Bm.default.createElement(Nm,t))}function Hv(e){let t=uo.get(e);t&&(t.unmount(),uo.delete(e))}return Xm(Rv);})();
/*! Bundled license information:

react/cjs/react.production.js:
  (**
   * @license React
   * react.production.js
   *
   * Copyright (c) Meta Platforms, Inc. and affiliates.
   *
   * This source code is licensed under the MIT license found in the
   * LICENSE file in the root directory of this source tree.
   *)

scheduler/cjs/scheduler.production.js:
  (**
   * @license React
   * scheduler.production.js
   *
   * Copyright (c) Meta Platforms, Inc. and affiliates.
   *
   * This source code is licensed under the MIT license found in the
   * LICENSE file in the root directory of this source tree.
   *)

react-dom/cjs/react-dom.production.js:
  (**
   * @license React
   * react-dom.production.js
   *
   * Copyright (c) Meta Platforms, Inc. and affiliates.
   *
   * This source code is licensed under the MIT license found in the
   * LICENSE file in the root directory of this source tree.
   *)

react-dom/cjs/react-dom-client.production.js:
  (**
   * @license React
   * react-dom-client.production.js
   *
   * Copyright (c) Meta Platforms, Inc. and affiliates.
   *
   * This source code is licensed under the MIT license found in the
   * LICENSE file in the root directory of this source tree.
   *)

@tanstack/table-core/build/lib/index.mjs:
  (**
     * table-core
     *
     * Copyright (c) TanStack
     *
     * This source code is licensed under the MIT license found in the
     * LICENSE.md file in the root directory of this source tree.
     *
     * @license MIT
     *)

@tanstack/react-table/build/lib/index.mjs:
  (**
     * react-table
     *
     * Copyright (c) TanStack
     *
     * This source code is licensed under the MIT license found in the
     * LICENSE.md file in the root directory of this source tree.
     *
     * @license MIT
     *)
*/
