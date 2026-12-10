import"./main-htp4nbev.js";var nW="187";var sW=0,U$=1,iW=2;var h7=1,oW=2,J7=3,Q9=0,cJ=1,nJ=2,b8=0,B9=1,x8=2,G$=3,E$=4,aW=5;var Q7=100,rW=101,tW=102,eW=103,JK=104,QK=200,$K=201,ZK=202,WK=203,KK=204,XK=205,HK=206,YK=207,UK=208,GK=209,EK=210,NK=211,qK=212,FK=213,OK=214,RK=0,LK=1,DK=2,N$=3,MK=4,VK=5,kK=6,BK=7,zK=0,_K=1,IK=2,W8=0,f7=1,b7=2,x7=3,g7=4,p7=5,m7=6,l7=7;var d7=301,$7=302,n6=303,s6=304,Z7=1000,W7=1001,i6=1002,R8=1003,o6=1004;var z9=1005;var fJ=1006,K7=1007;var L8=1008;var D8=1009,CK=1010,wK=1011,u7=1012,q$=1013,$9=1014,g8=1015,PJ=1016,F$=1017,O$=1018,_9=1020,PK=35902,AK=35899,TK=1021,SK=1022,p8=1023,X7=1026,Z9=1027,jK=1028,R$=1029,I9=1030,L$=1031;var D$=1033,a6=33776,r6=33777,t6=33778,e6=33779,M$=35840,V$=35841,k$=35842,B$=35843,z$=36196,_$=37492,I$=37496,C$=37488,w$=37489,JQ=37490,P$=37491,A$=37808,T$=37809,S$=37810,j$=37811,v$=37812,y$=37813,h$=37814,f$=37815,b$=37816,x$=37817,g$=37818,p$=37819,m$=37820,l$=37821,d$=36492,u$=36494,c$=36495,n$=36283,s$=36284,QQ=36285,i$=36286;var o$=2300,$Q=2301;var a$=0,c7=1,H7=2;var r$=0,vK=1,C9="",M8="srgb",tJ="srgb-linear",t$="linear",e0="srgb";var yK=512,hK=513,fK=514,e$=515,bK=516,xK=517,JZ=518,QZ=519;var $Z="300 es",ZZ=2000;function nH(J){for(let Q=J.length-1;Q>=0;--Q)if(J[Q]>=65535)return!0;return!1}function sH(J){return ArrayBuffer.isView(J)&&!(J instanceof DataView)}function t9(J){return document.createElementNS("http://www.w3.org/1999/xhtml",J)}function gK(){let J=t9("canvas");return J.style.display="block",J}var WW={},e9=null;function y7(...J){let Q="THREE."+J.shift();if(e9)e9("log",Q,...J);else console.log(Q,...J)}function pK(J){let Q=J[0];if(typeof Q==="string"&&Q.startsWith("TSL:")){let $=J[1];if($&&$.isStackTrace)J[0]+=" "+$.getLocation();else J[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return J}function C0(...J){J=pK(J);let Q="THREE."+J.shift();if(e9)e9("warn",Q,...J);else{let $=J[0];if($&&$.isStackTrace)console.warn($.getError(Q));else console.warn(Q,...J)}}function j0(...J){J=pK(J);let Q="THREE."+J.shift();if(e9)e9("error",Q,...J);else{let $=J[0];if($&&$.isStackTrace)console.error($.getError(Q));else console.error(Q,...J)}}function M9(...J){let Q=J.join(" ");if(Q in WW)return;WW[Q]=!0,C0(...J)}function mK(J,Q,$){return new Promise(function(Z,W){function K(){switch(J.clientWaitSync(Q,J.SYNC_FLUSH_COMMANDS_BIT,0)){case J.WAIT_FAILED:W();break;case J.TIMEOUT_EXPIRED:setTimeout(K,$);break;default:Z()}}setTimeout(K,$)})}var lK={[0]:0,[2]:6,[4]:4,[3]:5,[1]:1,[6]:2,[7]:7,[5]:3};class m8{addEventListener(J,Q){if(this._listeners===void 0)this._listeners={};let $=this._listeners;if($[J]===void 0)$[J]=[];if($[J].indexOf(Q)===-1)$[J].push(Q)}hasEventListener(J,Q){let $=this._listeners;if($===void 0)return!1;return $[J]!==void 0&&$[J].indexOf(Q)!==-1}removeEventListener(J,Q){let $=this._listeners;if($===void 0)return;let Z=$[J];if(Z!==void 0){let W=Z.indexOf(Q);if(W!==-1)Z.splice(W,1)}}dispatchEvent(J){let Q=this._listeners;if(Q===void 0)return;let $=Q[J.type];if($!==void 0){J.target=this;let Z=$.slice(0);for(let W=0,K=Z.length;W<K;W++)Z[W].call(this,J);J.target=null}}}var yJ=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"],KW=1234567,j7=Math.PI/180,V9=180/Math.PI;function z8(){let J=Math.random()*4294967295|0,Q=Math.random()*4294967295|0,$=Math.random()*4294967295|0,Z=Math.random()*4294967295|0;return(yJ[J&255]+yJ[J>>8&255]+yJ[J>>16&255]+yJ[J>>24&255]+"-"+yJ[Q&255]+yJ[Q>>8&255]+"-"+yJ[Q>>16&15|64]+yJ[Q>>24&255]+"-"+yJ[$&63|128]+yJ[$>>8&255]+"-"+yJ[$>>16&255]+yJ[$>>24&255]+yJ[Z&255]+yJ[Z>>8&255]+yJ[Z>>16&255]+yJ[Z>>24&255]).toLowerCase()}function d0(J,Q,$){return Math.max(Q,Math.min($,J))}function WZ(J,Q){return(J%Q+Q)%Q}function iH(J,Q,$,Z,W){return Z+(J-Q)*(W-Z)/($-Q)}function oH(J,Q,$){if(J!==Q)return($-J)/(Q-J);else return 0}function v7(J,Q,$){return(1-$)*J+$*Q}function aH(J,Q,$,Z){return v7(J,Q,1-Math.exp(-$*Z))}function rH(J,Q=1){return Q-Math.abs(WZ(J,Q*2)-Q)}function tH(J,Q,$){if(J<=Q)return 0;if(J>=$)return 1;return J=(J-Q)/($-Q),J*J*(3-2*J)}function eH(J,Q,$){if(J<=Q)return 0;if(J>=$)return 1;return J=(J-Q)/($-Q),J*J*J*(J*(J*6-15)+10)}function JY(J,Q){return J+Math.floor(Math.random()*(Q-J+1))}function QY(J,Q){return J+Math.random()*(Q-J)}function $Y(J){return J*(0.5-Math.random())}function ZY(J){if(J!==void 0)KW=J;let Q=KW+=1831565813;return Q=Math.imul(Q^Q>>>15,Q|1),Q^=Q+Math.imul(Q^Q>>>7,Q|61),((Q^Q>>>14)>>>0)/4294967296}function WY(J){return J*j7}function KY(J){return J*V9}function XY(J){return J>0&&Number.isInteger(J)&&2**Math.round(Math.log2(J))===J}function HY(J){return Math.pow(2,Math.ceil(Math.log(J)/Math.LN2))}function KZ(J){return Math.pow(2,Math.floor(Math.log(J)/Math.LN2))}function YY(J,Q,$,Z,W){let{cos:K,sin:X}=Math,H=K($/2),Y=X($/2),U=K((Q+Z)/2),G=X((Q+Z)/2),E=K((Q-Z)/2),N=X((Q-Z)/2),F=K((Z-Q)/2),L=X((Z-Q)/2);switch(W){case"XYX":J.set(H*G,Y*E,Y*N,H*U);break;case"YZY":J.set(Y*N,H*G,Y*E,H*U);break;case"ZXZ":J.set(Y*E,Y*N,H*G,H*U);break;case"XZX":J.set(H*G,Y*L,Y*F,H*U);break;case"YXY":J.set(Y*F,H*G,Y*L,H*U);break;case"ZYZ":J.set(Y*L,Y*F,H*G,H*U);break;default:C0("MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: "+W)}}function ZQ(J){switch(J.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function XZ(J,Q){if(Q.constructor===Float32Array)return J;let $=ZQ(Q);if($===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.max(J/$,-1)}function HZ(J,Q){if(Q.constructor===Float32Array)return J;let $=ZQ(Q);if($===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.round(J*$)}var l8={DEG2RAD:j7,RAD2DEG:V9,generateUUID:z8,clamp:d0,euclideanModulo:WZ,mapLinear:iH,inverseLerp:oH,lerp:v7,damp:aH,pingpong:rH,smoothstep:tH,smootherstep:eH,randInt:JY,randFloat:QY,randFloatSpread:$Y,seededRandom:ZY,degToRad:WY,radToDeg:KY,isPowerOfTwo:XY,ceilPowerOfTwo:HY,floorPowerOfTwo:KZ,setQuaternionFromProperEuler:YY,normalize:HZ,denormalize:XZ};class L0{static{this.prototype.isVector2=!0}constructor(J=0,Q=0){this.x=J,this.y=Q}get width(){return this.x}set width(J){this.x=J}get height(){return this.y}set height(J){this.y=J}set(J,Q){return this.x=J,this.y=Q,this}setScalar(J){return this.x=J,this.y=J,this}setX(J){return this.x=J,this}setY(J){return this.y=J,this}setComponent(J,Q){switch(J){case 0:this.x=Q;break;case 1:this.y=Q;break;default:throw new Error("THREE.Vector2: index is out of range: "+J)}return this}getComponent(J){switch(J){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+J)}}clone(){return new this.constructor(this.x,this.y)}copy(J){return this.x=J.x,this.y=J.y,this}add(J){return this.x+=J.x,this.y+=J.y,this}addScalar(J){return this.x+=J,this.y+=J,this}addVectors(J,Q){return this.x=J.x+Q.x,this.y=J.y+Q.y,this}addScaledVector(J,Q){return this.x+=J.x*Q,this.y+=J.y*Q,this}sub(J){return this.x-=J.x,this.y-=J.y,this}subScalar(J){return this.x-=J,this.y-=J,this}subVectors(J,Q){return this.x=J.x-Q.x,this.y=J.y-Q.y,this}multiply(J){return this.x*=J.x,this.y*=J.y,this}multiplyScalar(J){return this.x*=J,this.y*=J,this}divide(J){return this.x/=J.x,this.y/=J.y,this}divideScalar(J){return this.multiplyScalar(1/J)}applyMatrix3(J){let Q=this.x,$=this.y,Z=J.elements;return this.x=Z[0]*Q+Z[3]*$+Z[6],this.y=Z[1]*Q+Z[4]*$+Z[7],this}min(J){return this.x=Math.min(this.x,J.x),this.y=Math.min(this.y,J.y),this}max(J){return this.x=Math.max(this.x,J.x),this.y=Math.max(this.y,J.y),this}clamp(J,Q){return this.x=d0(this.x,J.x,Q.x),this.y=d0(this.y,J.y,Q.y),this}clampScalar(J,Q){return this.x=d0(this.x,J,Q),this.y=d0(this.y,J,Q),this}clampLength(J,Q){let $=this.length();return this.divideScalar($||1).multiplyScalar(d0($,J,Q))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(J){return this.x*J.x+this.y*J.y}cross(J){return this.x*J.y-this.y*J.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(J){let Q=Math.sqrt(this.lengthSq()*J.lengthSq());if(Q===0)return Math.PI/2;let $=this.dot(J)/Q;return Math.acos(d0($,-1,1))}distanceTo(J){return Math.sqrt(this.distanceToSquared(J))}distanceToSquared(J){let Q=this.x-J.x,$=this.y-J.y;return Q*Q+$*$}manhattanDistanceTo(J){return Math.abs(this.x-J.x)+Math.abs(this.y-J.y)}setLength(J){return this.normalize().multiplyScalar(J)}lerp(J,Q){return this.x+=(J.x-this.x)*Q,this.y+=(J.y-this.y)*Q,this}lerpVectors(J,Q,$){return this.x=J.x+(Q.x-J.x)*$,this.y=J.y+(Q.y-J.y)*$,this}equals(J){return J.x===this.x&&J.y===this.y}fromArray(J,Q=0){return this.x=J[Q],this.y=J[Q+1],this}toArray(J=[],Q=0){return J[Q]=this.x,J[Q+1]=this.y,J}fromBufferAttribute(J,Q){return this.x=J.getX(Q),this.y=J.getY(Q),this}rotateAround(J,Q){let $=Math.cos(Q),Z=Math.sin(Q),W=this.x-J.x,K=this.y-J.y;return this.x=W*$-K*Z+J.x,this.y=W*Z+K*$+J.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}}class K8{constructor(J=0,Q=0,$=0,Z=1){this.isQuaternion=!0,this._x=J,this._y=Q,this._z=$,this._w=Z}static slerpFlat(J,Q,$,Z,W,K,X){let H=$[Z+0],Y=$[Z+1],U=$[Z+2],G=$[Z+3],E=W[K+0],N=W[K+1],F=W[K+2],L=W[K+3];if(G!==L||H!==E||Y!==N||U!==F){let V=H*E+Y*N+U*F+G*L;if(V<0)E=-E,N=-N,F=-F,L=-L,V=-V;let q=1-X;if(V<0.9995){let O=Math.acos(V),z=Math.sin(O);q=Math.sin(q*O)/z,X=Math.sin(X*O)/z,H=H*q+E*X,Y=Y*q+N*X,U=U*q+F*X,G=G*q+L*X}else{H=H*q+E*X,Y=Y*q+N*X,U=U*q+F*X,G=G*q+L*X;let O=1/Math.sqrt(H*H+Y*Y+U*U+G*G);H*=O,Y*=O,U*=O,G*=O}}J[Q]=H,J[Q+1]=Y,J[Q+2]=U,J[Q+3]=G}static multiplyQuaternionsFlat(J,Q,$,Z,W,K){let X=$[Z],H=$[Z+1],Y=$[Z+2],U=$[Z+3],G=W[K],E=W[K+1],N=W[K+2],F=W[K+3];return J[Q]=X*F+U*G+H*N-Y*E,J[Q+1]=H*F+U*E+Y*G-X*N,J[Q+2]=Y*F+U*N+X*E-H*G,J[Q+3]=U*F-X*G-H*E-Y*N,J}get x(){return this._x}set x(J){this._x=J,this._onChangeCallback()}get y(){return this._y}set y(J){this._y=J,this._onChangeCallback()}get z(){return this._z}set z(J){this._z=J,this._onChangeCallback()}get w(){return this._w}set w(J){this._w=J,this._onChangeCallback()}set(J,Q,$,Z){return this._x=J,this._y=Q,this._z=$,this._w=Z,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(J){return this._x=J.x,this._y=J.y,this._z=J.z,this._w=J.w,this._onChangeCallback(),this}setFromEuler(J,Q=!0){let{_x:$,_y:Z,_z:W,_order:K}=J,X=Math.cos,H=Math.sin,Y=X($/2),U=X(Z/2),G=X(W/2),E=H($/2),N=H(Z/2),F=H(W/2);switch(K){case"XYZ":this._x=E*U*G+Y*N*F,this._y=Y*N*G-E*U*F,this._z=Y*U*F+E*N*G,this._w=Y*U*G-E*N*F;break;case"YXZ":this._x=E*U*G+Y*N*F,this._y=Y*N*G-E*U*F,this._z=Y*U*F-E*N*G,this._w=Y*U*G+E*N*F;break;case"ZXY":this._x=E*U*G-Y*N*F,this._y=Y*N*G+E*U*F,this._z=Y*U*F+E*N*G,this._w=Y*U*G-E*N*F;break;case"ZYX":this._x=E*U*G-Y*N*F,this._y=Y*N*G+E*U*F,this._z=Y*U*F-E*N*G,this._w=Y*U*G+E*N*F;break;case"YZX":this._x=E*U*G+Y*N*F,this._y=Y*N*G+E*U*F,this._z=Y*U*F-E*N*G,this._w=Y*U*G-E*N*F;break;case"XZY":this._x=E*U*G-Y*N*F,this._y=Y*N*G-E*U*F,this._z=Y*U*F+E*N*G,this._w=Y*U*G+E*N*F;break;default:C0("Quaternion: .setFromEuler() encountered an unknown order: "+K)}if(Q===!0)this._onChangeCallback();return this}setFromAxisAngle(J,Q){let $=Q/2,Z=Math.sin($);return this._x=J.x*Z,this._y=J.y*Z,this._z=J.z*Z,this._w=Math.cos($),this._onChangeCallback(),this}setFromRotationMatrix(J){let Q=J.elements,$=Q[0],Z=Q[4],W=Q[8],K=Q[1],X=Q[5],H=Q[9],Y=Q[2],U=Q[6],G=Q[10],E=$+X+G;if(E>0){let N=0.5/Math.sqrt(E+1);this._w=0.25/N,this._x=(U-H)*N,this._y=(W-Y)*N,this._z=(K-Z)*N}else if($>X&&$>G){let N=2*Math.sqrt(1+$-X-G);this._w=(U-H)/N,this._x=0.25*N,this._y=(Z+K)/N,this._z=(W+Y)/N}else if(X>G){let N=2*Math.sqrt(1+X-$-G);this._w=(W-Y)/N,this._x=(Z+K)/N,this._y=0.25*N,this._z=(H+U)/N}else{let N=2*Math.sqrt(1+G-$-X);this._w=(K-Z)/N,this._x=(W+Y)/N,this._y=(H+U)/N,this._z=0.25*N}return this._onChangeCallback(),this}setFromUnitVectors(J,Q){let $=J.dot(Q)+1;if($<0.00000001)if($=0,Math.abs(J.x)>Math.abs(J.z))this._x=-J.y,this._y=J.x,this._z=0,this._w=$;else this._x=0,this._y=-J.z,this._z=J.y,this._w=$;else this._x=J.y*Q.z-J.z*Q.y,this._y=J.z*Q.x-J.x*Q.z,this._z=J.x*Q.y-J.y*Q.x,this._w=$;return this.normalize()}angleTo(J){return 2*Math.acos(Math.abs(d0(this.dot(J),-1,1)))}rotateTowards(J,Q){let $=this.angleTo(J);if($===0)return this;let Z=Math.min(1,Q/$);return this.slerp(J,Z),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(J){return this._x*J._x+this._y*J._y+this._z*J._z+this._w*J._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let J=this.length();if(J===0)this._x=0,this._y=0,this._z=0,this._w=1;else J=1/J,this._x=this._x*J,this._y=this._y*J,this._z=this._z*J,this._w=this._w*J;return this._onChangeCallback(),this}multiply(J){return this.multiplyQuaternions(this,J)}premultiply(J){return this.multiplyQuaternions(J,this)}multiplyQuaternions(J,Q){let{_x:$,_y:Z,_z:W,_w:K}=J,X=Q._x,H=Q._y,Y=Q._z,U=Q._w;return this._x=$*U+K*X+Z*Y-W*H,this._y=Z*U+K*H+W*X-$*Y,this._z=W*U+K*Y+$*H-Z*X,this._w=K*U-$*X-Z*H-W*Y,this._onChangeCallback(),this}slerp(J,Q){let{_x:$,_y:Z,_z:W,_w:K}=J,X=this.dot(J);if(X<0)$=-$,Z=-Z,W=-W,K=-K,X=-X;let H=1-Q;if(X<0.9995){let Y=Math.acos(X),U=Math.sin(Y);H=Math.sin(H*Y)/U,Q=Math.sin(Q*Y)/U,this._x=this._x*H+$*Q,this._y=this._y*H+Z*Q,this._z=this._z*H+W*Q,this._w=this._w*H+K*Q,this._onChangeCallback()}else this._x=this._x*H+$*Q,this._y=this._y*H+Z*Q,this._z=this._z*H+W*Q,this._w=this._w*H+K*Q,this.normalize();return this}slerpQuaternions(J,Q,$){return this.copy(J).slerp(Q,$)}random(){let J=2*Math.PI*Math.random(),Q=2*Math.PI*Math.random(),$=Math.random(),Z=Math.sqrt(1-$),W=Math.sqrt($);return this.set(Z*Math.sin(J),Z*Math.cos(J),W*Math.sin(Q),W*Math.cos(Q))}equals(J){return J._x===this._x&&J._y===this._y&&J._z===this._z&&J._w===this._w}fromArray(J,Q=0){return this._x=J[Q],this._y=J[Q+1],this._z=J[Q+2],this._w=J[Q+3],this._onChangeCallback(),this}toArray(J=[],Q=0){return J[Q]=this._x,J[Q+1]=this._y,J[Q+2]=this._z,J[Q+3]=this._w,J}fromBufferAttribute(J,Q){return this._x=J.getX(Q),this._y=J.getY(Q),this._z=J.getZ(Q),this._w=J.getW(Q),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(J){return this._onChangeCallback=J,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}}class v{static{this.prototype.isVector3=!0}constructor(J=0,Q=0,$=0){this.x=J,this.y=Q,this.z=$}set(J,Q,$){if($===void 0)$=this.z;return this.x=J,this.y=Q,this.z=$,this}setScalar(J){return this.x=J,this.y=J,this.z=J,this}setX(J){return this.x=J,this}setY(J){return this.y=J,this}setZ(J){return this.z=J,this}setComponent(J,Q){switch(J){case 0:this.x=Q;break;case 1:this.y=Q;break;case 2:this.z=Q;break;default:throw new Error("THREE.Vector3: index is out of range: "+J)}return this}getComponent(J){switch(J){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+J)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(J){return this.x=J.x,this.y=J.y,this.z=J.z,this}add(J){return this.x+=J.x,this.y+=J.y,this.z+=J.z,this}addScalar(J){return this.x+=J,this.y+=J,this.z+=J,this}addVectors(J,Q){return this.x=J.x+Q.x,this.y=J.y+Q.y,this.z=J.z+Q.z,this}addScaledVector(J,Q){return this.x+=J.x*Q,this.y+=J.y*Q,this.z+=J.z*Q,this}sub(J){return this.x-=J.x,this.y-=J.y,this.z-=J.z,this}subScalar(J){return this.x-=J,this.y-=J,this.z-=J,this}subVectors(J,Q){return this.x=J.x-Q.x,this.y=J.y-Q.y,this.z=J.z-Q.z,this}multiply(J){return this.x*=J.x,this.y*=J.y,this.z*=J.z,this}multiplyScalar(J){return this.x*=J,this.y*=J,this.z*=J,this}multiplyVectors(J,Q){return this.x=J.x*Q.x,this.y=J.y*Q.y,this.z=J.z*Q.z,this}applyEuler(J){return this.applyQuaternion(XW.setFromEuler(J))}applyAxisAngle(J,Q){return this.applyQuaternion(XW.setFromAxisAngle(J,Q))}applyMatrix3(J){let Q=this.x,$=this.y,Z=this.z,W=J.elements;return this.x=W[0]*Q+W[3]*$+W[6]*Z,this.y=W[1]*Q+W[4]*$+W[7]*Z,this.z=W[2]*Q+W[5]*$+W[8]*Z,this}applyNormalMatrix(J){return this.applyMatrix3(J).normalize()}applyMatrix4(J){let Q=this.x,$=this.y,Z=this.z,W=J.elements,K=1/(W[3]*Q+W[7]*$+W[11]*Z+W[15]);return this.x=(W[0]*Q+W[4]*$+W[8]*Z+W[12])*K,this.y=(W[1]*Q+W[5]*$+W[9]*Z+W[13])*K,this.z=(W[2]*Q+W[6]*$+W[10]*Z+W[14])*K,this}applyQuaternion(J){let Q=this.x,$=this.y,Z=this.z,W=J.x,K=J.y,X=J.z,H=J.w,Y=2*(K*Z-X*$),U=2*(X*Q-W*Z),G=2*(W*$-K*Q);return this.x=Q+H*Y+K*G-X*U,this.y=$+H*U+X*Y-W*G,this.z=Z+H*G+W*U-K*Y,this}project(J){return this.applyMatrix4(J.matrixWorldInverse).applyMatrix4(J.projectionMatrix)}unproject(J){return this.applyMatrix4(J.projectionMatrixInverse).applyMatrix4(J.matrixWorld)}transformDirection(J){let Q=this.x,$=this.y,Z=this.z,W=J.elements;return this.x=W[0]*Q+W[4]*$+W[8]*Z,this.y=W[1]*Q+W[5]*$+W[9]*Z,this.z=W[2]*Q+W[6]*$+W[10]*Z,this.normalize()}divide(J){return this.x/=J.x,this.y/=J.y,this.z/=J.z,this}divideScalar(J){return this.multiplyScalar(1/J)}min(J){return this.x=Math.min(this.x,J.x),this.y=Math.min(this.y,J.y),this.z=Math.min(this.z,J.z),this}max(J){return this.x=Math.max(this.x,J.x),this.y=Math.max(this.y,J.y),this.z=Math.max(this.z,J.z),this}clamp(J,Q){return this.x=d0(this.x,J.x,Q.x),this.y=d0(this.y,J.y,Q.y),this.z=d0(this.z,J.z,Q.z),this}clampScalar(J,Q){return this.x=d0(this.x,J,Q),this.y=d0(this.y,J,Q),this.z=d0(this.z,J,Q),this}clampLength(J,Q){let $=this.length();return this.divideScalar($||1).multiplyScalar(d0($,J,Q))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(J){return this.x*J.x+this.y*J.y+this.z*J.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(J){return this.normalize().multiplyScalar(J)}lerp(J,Q){return this.x+=(J.x-this.x)*Q,this.y+=(J.y-this.y)*Q,this.z+=(J.z-this.z)*Q,this}lerpVectors(J,Q,$){return this.x=J.x+(Q.x-J.x)*$,this.y=J.y+(Q.y-J.y)*$,this.z=J.z+(Q.z-J.z)*$,this}cross(J){return this.crossVectors(this,J)}crossVectors(J,Q){let{x:$,y:Z,z:W}=J,K=Q.x,X=Q.y,H=Q.z;return this.x=Z*H-W*X,this.y=W*K-$*H,this.z=$*X-Z*K,this}projectOnVector(J){let Q=J.lengthSq();if(Q===0)return this.set(0,0,0);let $=J.dot(this)/Q;return this.copy(J).multiplyScalar($)}projectOnPlane(J){return bQ.copy(this).projectOnVector(J),this.sub(bQ)}reflect(J){return this.sub(bQ.copy(J).multiplyScalar(2*this.dot(J)))}angleTo(J){let Q=Math.sqrt(this.lengthSq()*J.lengthSq());if(Q===0)return Math.PI/2;let $=this.dot(J)/Q;return Math.acos(d0($,-1,1))}distanceTo(J){return Math.sqrt(this.distanceToSquared(J))}distanceToSquared(J){let Q=this.x-J.x,$=this.y-J.y,Z=this.z-J.z;return Q*Q+$*$+Z*Z}manhattanDistanceTo(J){return Math.abs(this.x-J.x)+Math.abs(this.y-J.y)+Math.abs(this.z-J.z)}setFromSpherical(J){return this.setFromSphericalCoords(J.radius,J.phi,J.theta)}setFromSphericalCoords(J,Q,$){let Z=Math.sin(Q)*J;return this.x=Z*Math.sin($),this.y=Math.cos(Q)*J,this.z=Z*Math.cos($),this}setFromCylindrical(J){return this.setFromCylindricalCoords(J.radius,J.theta,J.y)}setFromCylindricalCoords(J,Q,$){return this.x=J*Math.sin(Q),this.y=$,this.z=J*Math.cos(Q),this}setFromMatrixPosition(J){let Q=J.elements;return this.x=Q[12],this.y=Q[13],this.z=Q[14],this}setFromMatrixScale(J){let Q=this.setFromMatrixColumn(J,0).length(),$=this.setFromMatrixColumn(J,1).length(),Z=this.setFromMatrixColumn(J,2).length();return this.x=Q,this.y=$,this.z=Z,this}setFromMatrixColumn(J,Q){return this.fromArray(J.elements,Q*4)}setFromMatrix3Column(J,Q){return this.fromArray(J.elements,Q*3)}setFromEuler(J){return this.x=J._x,this.y=J._y,this.z=J._z,this}setFromColor(J){return this.x=J.r,this.y=J.g,this.z=J.b,this}equals(J){return J.x===this.x&&J.y===this.y&&J.z===this.z}fromArray(J,Q=0){return this.x=J[Q],this.y=J[Q+1],this.z=J[Q+2],this}toArray(J=[],Q=0){return J[Q]=this.x,J[Q+1]=this.y,J[Q+2]=this.z,J}fromBufferAttribute(J,Q){return this.x=J.getX(Q),this.y=J.getY(Q),this.z=J.getZ(Q),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let J=Math.random()*Math.PI*2,Q=Math.random()*2-1,$=Math.sqrt(1-Q*Q);return this.x=$*Math.cos(J),this.y=Q,this.z=$*Math.sin(J),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}}var bQ=new v,XW=new K8;class y0{static{this.prototype.isMatrix3=!0}constructor(J,Q,$,Z,W,K,X,H,Y){if(this.elements=[1,0,0,0,1,0,0,0,1],J!==void 0)this.set(J,Q,$,Z,W,K,X,H,Y)}set(J,Q,$,Z,W,K,X,H,Y){let U=this.elements;return U[0]=J,U[1]=Z,U[2]=X,U[3]=Q,U[4]=W,U[5]=H,U[6]=$,U[7]=K,U[8]=Y,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(J){let Q=this.elements,$=J.elements;return Q[0]=$[0],Q[1]=$[1],Q[2]=$[2],Q[3]=$[3],Q[4]=$[4],Q[5]=$[5],Q[6]=$[6],Q[7]=$[7],Q[8]=$[8],this}extractBasis(J,Q,$){return J.setFromMatrix3Column(this,0),Q.setFromMatrix3Column(this,1),$.setFromMatrix3Column(this,2),this}setFromMatrix4(J){let Q=J.elements;return this.set(Q[0],Q[4],Q[8],Q[1],Q[5],Q[9],Q[2],Q[6],Q[10]),this}multiply(J){return this.multiplyMatrices(this,J)}premultiply(J){return this.multiplyMatrices(J,this)}multiplyMatrices(J,Q){let $=J.elements,Z=Q.elements,W=this.elements,K=$[0],X=$[3],H=$[6],Y=$[1],U=$[4],G=$[7],E=$[2],N=$[5],F=$[8],L=Z[0],V=Z[3],q=Z[6],O=Z[1],z=Z[4],_=Z[7],k=Z[2],C=Z[5],w=Z[8];return W[0]=K*L+X*O+H*k,W[3]=K*V+X*z+H*C,W[6]=K*q+X*_+H*w,W[1]=Y*L+U*O+G*k,W[4]=Y*V+U*z+G*C,W[7]=Y*q+U*_+G*w,W[2]=E*L+N*O+F*k,W[5]=E*V+N*z+F*C,W[8]=E*q+N*_+F*w,this}multiplyScalar(J){let Q=this.elements;return Q[0]*=J,Q[3]*=J,Q[6]*=J,Q[1]*=J,Q[4]*=J,Q[7]*=J,Q[2]*=J,Q[5]*=J,Q[8]*=J,this}determinant(){let J=this.elements,Q=J[0],$=J[1],Z=J[2],W=J[3],K=J[4],X=J[5],H=J[6],Y=J[7],U=J[8];return Q*K*U-Q*X*Y-$*W*U+$*X*H+Z*W*Y-Z*K*H}invert(){let J=this.elements,Q=J[0],$=J[1],Z=J[2],W=J[3],K=J[4],X=J[5],H=J[6],Y=J[7],U=J[8],G=U*K-X*Y,E=X*H-U*W,N=Y*W-K*H,F=Q*G+$*E+Z*N;if(F===0)return this.set(0,0,0,0,0,0,0,0,0);let L=1/F;return J[0]=G*L,J[1]=(Z*Y-U*$)*L,J[2]=(X*$-Z*K)*L,J[3]=E*L,J[4]=(U*Q-Z*H)*L,J[5]=(Z*W-X*Q)*L,J[6]=N*L,J[7]=($*H-Y*Q)*L,J[8]=(K*Q-$*W)*L,this}transpose(){let J,Q=this.elements;return J=Q[1],Q[1]=Q[3],Q[3]=J,J=Q[2],Q[2]=Q[6],Q[6]=J,J=Q[5],Q[5]=Q[7],Q[7]=J,this}getNormalMatrix(J){return this.setFromMatrix4(J).invert().transpose()}transposeIntoArray(J){let Q=this.elements;return J[0]=Q[0],J[1]=Q[3],J[2]=Q[6],J[3]=Q[1],J[4]=Q[4],J[5]=Q[7],J[6]=Q[2],J[7]=Q[5],J[8]=Q[8],this}setUvTransform(J,Q,$,Z,W,K,X){let H=Math.cos(W),Y=Math.sin(W);return this.set($*H,$*Y,-$*(H*K+Y*X)+K+J,-Z*Y,Z*H,-Z*(-Y*K+H*X)+X+Q,0,0,1),this}scale(J,Q){return M9("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(xQ.makeScale(J,Q)),this}rotate(J){return M9("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(xQ.makeRotation(-J)),this}translate(J,Q){return M9("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(xQ.makeTranslation(J,Q)),this}makeTranslation(J,Q){if(J.isVector2)this.set(1,0,J.x,0,1,J.y,0,0,1);else this.set(1,0,J,0,1,Q,0,0,1);return this}makeRotation(J){let Q=Math.cos(J),$=Math.sin(J);return this.set(Q,-$,0,$,Q,0,0,0,1),this}makeScale(J,Q){return this.set(J,0,0,0,Q,0,0,0,1),this}equals(J){let Q=this.elements,$=J.elements;for(let Z=0;Z<9;Z++)if(Q[Z]!==$[Z])return!1;return!0}fromArray(J,Q=0){for(let $=0;$<9;$++)this.elements[$]=J[$+Q];return this}toArray(J=[],Q=0){let $=this.elements;return J[Q]=$[0],J[Q+1]=$[1],J[Q+2]=$[2],J[Q+3]=$[3],J[Q+4]=$[4],J[Q+5]=$[5],J[Q+6]=$[6],J[Q+7]=$[7],J[Q+8]=$[8],J}clone(){return new this.constructor().fromArray(this.elements)}}var xQ=new y0,HW=new y0().set(0.4123908,0.3575843,0.1804808,0.212639,0.7151687,0.0721923,0.0193308,0.1191948,0.9505322),YW=new y0().set(3.2409699,-1.5373832,-0.4986108,-0.9692436,1.8759675,0.0415551,0.0556301,-0.203977,1.0569715);function UY(){let J={enabled:!0,workingColorSpace:"srgb-linear",spaces:{},convert:function(W,K,X){if(this.enabled===!1||K===X||!K||!X)return W;if(this.spaces[K].transfer==="srgb")W.r=h8(W.r),W.g=h8(W.g),W.b=h8(W.b);if(this.spaces[K].primaries!==this.spaces[X].primaries)W.applyMatrix3(this.spaces[K].toXYZ),W.applyMatrix3(this.spaces[X].fromXYZ);if(this.spaces[X].transfer==="srgb")W.r=r9(W.r),W.g=r9(W.g),W.b=r9(W.b);return W},workingToColorSpace:function(W,K){return this.convert(W,this.workingColorSpace,K)},colorSpaceToWorking:function(W,K){return this.convert(W,K,this.workingColorSpace)},getPrimaries:function(W){return this.spaces[W].primaries},getTransfer:function(W){if(W==="")return"linear";return this.spaces[W].transfer},getToneMappingMode:function(W){return this.spaces[W].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(W,K=this.workingColorSpace){return W.fromArray(this.spaces[K].luminanceCoefficients)},define:function(W){Object.assign(this.spaces,W)},_getMatrix:function(W,K,X){return W.copy(this.spaces[X].fromXYZ).multiply(this.spaces[K].toXYZ)},_getDrawingBufferColorSpace:function(W){return this.spaces[W].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(W=this.workingColorSpace){return this.spaces[W].workingColorSpaceConfig.unpackColorSpace}},Q=[0.64,0.33,0.3,0.6,0.15,0.06],$=[0.2126,0.7152,0.0722],Z=[0.3127,0.329];return J.define({["srgb-linear"]:{primaries:Q,whitePoint:Z,transfer:"linear",toXYZ:HW,fromXYZ:YW,luminanceCoefficients:$,workingColorSpaceConfig:{unpackColorSpace:"srgb"},outputColorSpaceConfig:{drawingBufferColorSpace:"srgb"}},["srgb"]:{primaries:Q,whitePoint:Z,transfer:"srgb",toXYZ:HW,fromXYZ:YW,luminanceCoefficients:$,outputColorSpaceConfig:{drawingBufferColorSpace:"srgb"}}}),J}var g0=UY();function h8(J){return J<0.04045?J*0.0773993808:Math.pow(J*0.9478672986+0.0521327014,2.4)}function r9(J){return J<0.0031308?J*12.92:1.055*Math.pow(J,0.41666)-0.055}var v9;class YZ{static getDataURL(J,Q="image/png"){if(/^data:/i.test(J.src))return J.src;if(typeof HTMLCanvasElement==="undefined")return J.src;let $;if(J instanceof HTMLCanvasElement)$=J;else{if(v9===void 0)v9=t9("canvas");v9.width=J.width,v9.height=J.height;let Z=v9.getContext("2d");if(J instanceof ImageData)Z.putImageData(J,0,0);else Z.drawImage(J,0,0,J.width,J.height);$=v9}return $.toDataURL(Q)}static sRGBToLinear(J){if(typeof HTMLImageElement!=="undefined"&&J instanceof HTMLImageElement||typeof HTMLCanvasElement!=="undefined"&&J instanceof HTMLCanvasElement||typeof ImageBitmap!=="undefined"&&J instanceof ImageBitmap){let Q=t9("canvas");Q.width=J.width,Q.height=J.height;let $=Q.getContext("2d");$.drawImage(J,0,0,J.width,J.height);let Z=$.getImageData(0,0,J.width,J.height),W=Z.data;for(let K=0;K<W.length;K++)W[K]=h8(W[K]/255)*255;return $.putImageData(Z,0,0),Q}else if(J.data){let Q=J.data.slice(0);for(let $=0;$<Q.length;$++)if(Q instanceof Uint8Array||Q instanceof Uint8ClampedArray)Q[$]=Math.floor(h8(Q[$]/255)*255);else Q[$]=h8(Q[$]);return{data:Q,width:J.width,height:J.height}}else return C0("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),J}}var GY=0;class n7{constructor(J=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:GY++}),this.uuid=z8(),this.data=J,this.dataReady=!0,this.version=0}getSize(J){let Q=this.data;if(typeof HTMLVideoElement!=="undefined"&&Q instanceof HTMLVideoElement)J.set(Q.videoWidth,Q.videoHeight,0);else if(typeof VideoFrame!=="undefined"&&Q instanceof VideoFrame)J.set(Q.displayWidth,Q.displayHeight,0);else if(Q!==null)J.set(Q.width||0,Q.height||0,Q.depth||0);else J.set(0,0,0);return J}set needsUpdate(J){if(J===!0)this.version++}toJSON(J){let Q=J===void 0||typeof J==="string";if(!Q&&J.images[this.uuid]!==void 0)return J.images[this.uuid];let $={uuid:this.uuid,url:""},Z=this.data;if(Z!==null){let W;if(Array.isArray(Z)){W=[];for(let K=0,X=Z.length;K<X;K++)if(Z[K].isDataTexture)W.push(gQ(Z[K].image));else W.push(gQ(Z[K]))}else W=gQ(Z);$.url=W}if(!Q)J.images[this.uuid]=$;return $}}function gQ(J){if(typeof HTMLImageElement!=="undefined"&&J instanceof HTMLImageElement||typeof HTMLCanvasElement!=="undefined"&&J instanceof HTMLCanvasElement||typeof ImageBitmap!=="undefined"&&J instanceof ImageBitmap)return YZ.getDataURL(J);else if(J.data)return{data:Array.from(J.data),width:J.width,height:J.height,type:J.data.constructor.name};else return C0("Texture: Unable to serialize Texture."),{}}var EY=0,pQ=new v;class FJ extends m8{constructor(J=FJ.DEFAULT_IMAGE,Q=FJ.DEFAULT_MAPPING,$=1001,Z=1001,W=1006,K=1008,X=1023,H=1009,Y=FJ.DEFAULT_ANISOTROPY,U=""){super();this.isTexture=!0,Object.defineProperty(this,"id",{value:EY++}),this.uuid=z8(),this.name="",this.source=new n7(J),this.mipmaps=[],this.mapping=Q,this.channel=0,this.wrapS=$,this.wrapT=Z,this.magFilter=W,this.minFilter=K,this.anisotropy=Y,this.format=X,this.internalFormat=null,this.type=H,this.offset=new L0(0,0),this.repeat=new L0(1,1),this.center=new L0(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new y0,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=U,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=J&&J.depth&&J.depth>1?!0:!1,this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(pQ).x}get height(){return this.source.getSize(pQ).y}get depth(){return this.source.getSize(pQ).z}get image(){return this.source.data}set image(J){this.source.data=J}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(J,Q){this.updateRanges.push({start:J,count:Q})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(J){return this.name=J.name,this.source=J.source,this.mipmaps=J.mipmaps.slice(0),this.mapping=J.mapping,this.channel=J.channel,this.wrapS=J.wrapS,this.wrapT=J.wrapT,this.magFilter=J.magFilter,this.minFilter=J.minFilter,this.anisotropy=J.anisotropy,this.format=J.format,this.internalFormat=J.internalFormat,this.type=J.type,this.normalized=J.normalized,this.offset.copy(J.offset),this.repeat.copy(J.repeat),this.center.copy(J.center),this.rotation=J.rotation,this.matrixAutoUpdate=J.matrixAutoUpdate,this.matrix.copy(J.matrix),this.generateMipmaps=J.generateMipmaps,this.mipmapsAutoUpdate=J.mipmapsAutoUpdate,this.premultiplyAlpha=J.premultiplyAlpha,this.flipY=J.flipY,this.unpackAlignment=J.unpackAlignment,this.colorSpace=J.colorSpace,this.renderTarget=J.renderTarget,this.isRenderTargetTexture=J.isRenderTargetTexture,this.isPMREMTexture=J.isPMREMTexture,this.isArrayTexture=J.isArrayTexture,this.userData=JSON.parse(JSON.stringify(J.userData)),this.needsUpdate=!0,this}setValues(J){for(let Q in J){let $=J[Q];if($===void 0){C0(`Texture.setValues(): parameter '${Q}' has value of undefined.`);continue}let Z=this[Q];if(Z===void 0){C0(`Texture.setValues(): property '${Q}' does not exist.`);continue}if(Z&&$&&(Z.isVector2&&$.isVector2))Z.copy($);else if(Z&&$&&(Z.isVector3&&$.isVector3))Z.copy($);else if(Z&&$&&(Z.isMatrix3&&$.isMatrix3))Z.copy($);else this[Q]=$}}toJSON(J){let Q=J===void 0||typeof J==="string";if(!Q&&J.textures[this.uuid]!==void 0)return J.textures[this.uuid];let $={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(J).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};if(Object.keys(this.userData).length>0)$.userData=this.userData;if(!Q)J.textures[this.uuid]=$;return $}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(J){if(this.mapping!==300)return J;if(J.applyMatrix3(this.matrix),J.x<0||J.x>1)switch(this.wrapS){case 1000:J.x=J.x-Math.floor(J.x);break;case 1001:J.x=J.x<0?0:1;break;case 1002:if(Math.abs(Math.floor(J.x)%2)===1)J.x=Math.ceil(J.x)-J.x;else J.x=J.x-Math.floor(J.x);break}if(J.y<0||J.y>1)switch(this.wrapT){case 1000:J.y=J.y-Math.floor(J.y);break;case 1001:J.y=J.y<0?0:1;break;case 1002:if(Math.abs(Math.floor(J.y)%2)===1)J.y=Math.ceil(J.y)-J.y;else J.y=J.y-Math.floor(J.y);break}if(this.flipY)J.y=1-J.y;return J}set needsUpdate(J){if(J===!0)this.version++,this.source.needsUpdate=!0}set needsPMREMUpdate(J){if(J===!0)this.pmremVersion++}}FJ.DEFAULT_IMAGE=null;FJ.DEFAULT_MAPPING=300;FJ.DEFAULT_ANISOTROPY=1;class a0{static{this.prototype.isVector4=!0}constructor(J=0,Q=0,$=0,Z=1){this.x=J,this.y=Q,this.z=$,this.w=Z}get width(){return this.z}set width(J){this.z=J}get height(){return this.w}set height(J){this.w=J}set(J,Q,$,Z){return this.x=J,this.y=Q,this.z=$,this.w=Z,this}setScalar(J){return this.x=J,this.y=J,this.z=J,this.w=J,this}setX(J){return this.x=J,this}setY(J){return this.y=J,this}setZ(J){return this.z=J,this}setW(J){return this.w=J,this}setComponent(J,Q){switch(J){case 0:this.x=Q;break;case 1:this.y=Q;break;case 2:this.z=Q;break;case 3:this.w=Q;break;default:throw new Error("THREE.Vector4: index is out of range: "+J)}return this}getComponent(J){switch(J){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+J)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(J){return this.x=J.x,this.y=J.y,this.z=J.z,this.w=J.w!==void 0?J.w:1,this}add(J){return this.x+=J.x,this.y+=J.y,this.z+=J.z,this.w+=J.w,this}addScalar(J){return this.x+=J,this.y+=J,this.z+=J,this.w+=J,this}addVectors(J,Q){return this.x=J.x+Q.x,this.y=J.y+Q.y,this.z=J.z+Q.z,this.w=J.w+Q.w,this}addScaledVector(J,Q){return this.x+=J.x*Q,this.y+=J.y*Q,this.z+=J.z*Q,this.w+=J.w*Q,this}sub(J){return this.x-=J.x,this.y-=J.y,this.z-=J.z,this.w-=J.w,this}subScalar(J){return this.x-=J,this.y-=J,this.z-=J,this.w-=J,this}subVectors(J,Q){return this.x=J.x-Q.x,this.y=J.y-Q.y,this.z=J.z-Q.z,this.w=J.w-Q.w,this}multiply(J){return this.x*=J.x,this.y*=J.y,this.z*=J.z,this.w*=J.w,this}multiplyScalar(J){return this.x*=J,this.y*=J,this.z*=J,this.w*=J,this}applyMatrix4(J){let Q=this.x,$=this.y,Z=this.z,W=this.w,K=J.elements;return this.x=K[0]*Q+K[4]*$+K[8]*Z+K[12]*W,this.y=K[1]*Q+K[5]*$+K[9]*Z+K[13]*W,this.z=K[2]*Q+K[6]*$+K[10]*Z+K[14]*W,this.w=K[3]*Q+K[7]*$+K[11]*Z+K[15]*W,this}divide(J){return this.x/=J.x,this.y/=J.y,this.z/=J.z,this.w/=J.w,this}divideScalar(J){return this.multiplyScalar(1/J)}setAxisAngleFromQuaternion(J){this.w=2*Math.acos(J.w);let Q=Math.sqrt(1-J.w*J.w);if(Q<0.0001)this.x=1,this.y=0,this.z=0;else this.x=J.x/Q,this.y=J.y/Q,this.z=J.z/Q;return this}setAxisAngleFromRotationMatrix(J){let Q,$,Z,W,K=0.01,X=0.1,H=J.elements,Y=H[0],U=H[4],G=H[8],E=H[1],N=H[5],F=H[9],L=H[2],V=H[6],q=H[10];if(Math.abs(U-E)<0.01&&Math.abs(G-L)<0.01&&Math.abs(F-V)<0.01){if(Math.abs(U+E)<0.1&&Math.abs(G+L)<0.1&&Math.abs(F+V)<0.1&&Math.abs(Y+N+q-3)<0.1)return this.set(1,0,0,0),this;Q=Math.PI;let z=(Y+1)/2,_=(N+1)/2,k=(q+1)/2,C=(U+E)/4,w=(G+L)/4,R=(F+V)/4;if(z>_&&z>k)if(z<0.01)$=0,Z=0.707106781,W=0.707106781;else $=Math.sqrt(z),Z=C/$,W=w/$;else if(_>k)if(_<0.01)$=0.707106781,Z=0,W=0.707106781;else Z=Math.sqrt(_),$=C/Z,W=R/Z;else if(k<0.01)$=0.707106781,Z=0.707106781,W=0;else W=Math.sqrt(k),$=w/W,Z=R/W;return this.set($,Z,W,Q),this}let O=Math.sqrt((V-F)*(V-F)+(G-L)*(G-L)+(E-U)*(E-U));if(Math.abs(O)<0.001)O=1;return this.x=(V-F)/O,this.y=(G-L)/O,this.z=(E-U)/O,this.w=Math.acos((Y+N+q-1)/2),this}setFromMatrixPosition(J){let Q=J.elements;return this.x=Q[12],this.y=Q[13],this.z=Q[14],this.w=Q[15],this}min(J){return this.x=Math.min(this.x,J.x),this.y=Math.min(this.y,J.y),this.z=Math.min(this.z,J.z),this.w=Math.min(this.w,J.w),this}max(J){return this.x=Math.max(this.x,J.x),this.y=Math.max(this.y,J.y),this.z=Math.max(this.z,J.z),this.w=Math.max(this.w,J.w),this}clamp(J,Q){return this.x=d0(this.x,J.x,Q.x),this.y=d0(this.y,J.y,Q.y),this.z=d0(this.z,J.z,Q.z),this.w=d0(this.w,J.w,Q.w),this}clampScalar(J,Q){return this.x=d0(this.x,J,Q),this.y=d0(this.y,J,Q),this.z=d0(this.z,J,Q),this.w=d0(this.w,J,Q),this}clampLength(J,Q){let $=this.length();return this.divideScalar($||1).multiplyScalar(d0($,J,Q))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(J){return this.x*J.x+this.y*J.y+this.z*J.z+this.w*J.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(J){return this.normalize().multiplyScalar(J)}lerp(J,Q){return this.x+=(J.x-this.x)*Q,this.y+=(J.y-this.y)*Q,this.z+=(J.z-this.z)*Q,this.w+=(J.w-this.w)*Q,this}lerpVectors(J,Q,$){return this.x=J.x+(Q.x-J.x)*$,this.y=J.y+(Q.y-J.y)*$,this.z=J.z+(Q.z-J.z)*$,this.w=J.w+(Q.w-J.w)*$,this}equals(J){return J.x===this.x&&J.y===this.y&&J.z===this.z&&J.w===this.w}fromArray(J,Q=0){return this.x=J[Q],this.y=J[Q+1],this.z=J[Q+2],this.w=J[Q+3],this}toArray(J=[],Q=0){return J[Q]=this.x,J[Q+1]=this.y,J[Q+2]=this.z,J[Q+3]=this.w,J}fromBufferAttribute(J,Q){return this.x=J.getX(Q),this.y=J.getY(Q),this.z=J.getZ(Q),this.w=J.getW(Q),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}}class UZ extends m8{constructor(J=1,Q=1,$={}){super();$=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:1006,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},$),this.isRenderTarget=!0,this.width=J,this.height=Q,this.depth=$.depth,this.scissor=new a0(0,0,J,Q),this.scissorTest=!1,this.viewport=new a0(0,0,J,Q),this.textures=[];let Z=$.count;for(let W=0;W<Z;W++)this.textures[W]=new FJ({width:J,height:Q,depth:$.depth}),this.textures[W].isRenderTargetTexture=!0,this.textures[W].renderTarget=this;this._setTextureOptions($),this.depthBuffer=$.depthBuffer,this.stencilBuffer=$.stencilBuffer,this.resolveColorBuffer=$.resolveColorBuffer,this.resolveDepthBuffer=$.resolveDepthBuffer,this.resolveStencilBuffer=$.resolveStencilBuffer,this.storeMultisampledColorBuffer=$.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=$.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=$.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=$.depthTexture,this.samples=$.samples,this.multiview=$.multiview,this.useArrayDepthTexture=$.useArrayDepthTexture}_setTextureOptions(J={}){let Q={minFilter:1006,generateMipmaps:!1,flipY:!1,internalFormat:null};if(J.mapping!==void 0)Q.mapping=J.mapping;if(J.wrapS!==void 0)Q.wrapS=J.wrapS;if(J.wrapT!==void 0)Q.wrapT=J.wrapT;if(J.wrapR!==void 0)Q.wrapR=J.wrapR;if(J.magFilter!==void 0)Q.magFilter=J.magFilter;if(J.minFilter!==void 0)Q.minFilter=J.minFilter;if(J.format!==void 0)Q.format=J.format;if(J.type!==void 0)Q.type=J.type;if(J.anisotropy!==void 0)Q.anisotropy=J.anisotropy;if(J.colorSpace!==void 0)Q.colorSpace=J.colorSpace;if(J.flipY!==void 0)Q.flipY=J.flipY;if(J.generateMipmaps!==void 0)Q.generateMipmaps=J.generateMipmaps;if(J.mipmapsAutoUpdate!==void 0)Q.mipmapsAutoUpdate=J.mipmapsAutoUpdate;if(J.internalFormat!==void 0)Q.internalFormat=J.internalFormat;for(let $=0;$<this.textures.length;$++)this.textures[$].setValues(Q)}get texture(){return this.textures[0]}set texture(J){this.textures[0]=J}set depthTexture(J){if(this._depthTexture!==null&&this._depthTexture.renderTarget===this)this._depthTexture.renderTarget=null;if(J!==null&&J.renderTarget===null)J.renderTarget=this;this._depthTexture=J}get depthTexture(){return this._depthTexture}setSize(J,Q,$=1){if(this.width!==J||this.height!==Q||this.depth!==$){this.width=J,this.height=Q,this.depth=$;for(let Z=0,W=this.textures.length;Z<W;Z++)if(this.textures[Z].image.width=J,this.textures[Z].image.height=Q,this.textures[Z].image.depth=$,this.textures[Z].isData3DTexture!==!0)this.textures[Z].isArrayTexture=this.textures[Z].image.depth>1;this.dispose()}this.viewport.set(0,0,J,Q),this.scissor.set(0,0,J,Q)}clone(){return new this.constructor().copy(this)}copy(J){this.width=J.width,this.height=J.height,this.depth=J.depth,this.scissor.copy(J.scissor),this.scissorTest=J.scissorTest,this.viewport.copy(J.viewport),this.textures.length=0;for(let Q=0,$=J.textures.length;Q<$;Q++){this.textures[Q]=J.textures[Q].clone(),this.textures[Q].isRenderTargetTexture=!0,this.textures[Q].renderTarget=this;let Z=Object.assign({},J.textures[Q].image);this.textures[Q].source=new n7(Z)}if(this.depthBuffer=J.depthBuffer,this.stencilBuffer=J.stencilBuffer,this.resolveColorBuffer=J.resolveColorBuffer,this.resolveDepthBuffer=J.resolveDepthBuffer,this.resolveStencilBuffer=J.resolveStencilBuffer,this.storeMultisampledColorBuffer=J.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=J.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=J.storeMultisampledStencilBuffer,J.depthTexture!==null)if(J.depthTexture.renderTarget===J){let Q=J.depthTexture.clone();Q.renderTarget=null,this.depthTexture=Q}else this.depthTexture=J.depthTexture;else this.depthTexture=null;return this.samples=J.samples,this.multiview=J.multiview,this.useArrayDepthTexture=J.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}}class VJ extends UZ{constructor(J=1,Q=1,$={}){super(J,Q,$);this.isWebGLRenderTarget=!0}}class WQ extends FJ{constructor(J=null,Q=1,$=1,Z=1){super(null);this.isDataArrayTexture=!0,this.image={data:J,width:Q,height:$,depth:Z},this.magFilter=1003,this.minFilter=1003,this.wrapR=1001,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(J){return super.copy(J),this.wrapR=J.wrapR,this}addLayerUpdate(J){this.layerUpdates.add(J)}clearLayerUpdates(){this.layerUpdates.clear()}}class GZ extends FJ{constructor(J=null,Q=1,$=1,Z=1){super(null);this.isData3DTexture=!0,this.image={data:J,width:Q,height:$,depth:Z},this.magFilter=1003,this.minFilter=1003,this.wrapR=1001,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(J){return super.copy(J),this.wrapR=J.wrapR,this}}class v0{static{this.prototype.isMatrix4=!0}constructor(J,Q,$,Z,W,K,X,H,Y,U,G,E,N,F,L,V){if(this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],J!==void 0)this.set(J,Q,$,Z,W,K,X,H,Y,U,G,E,N,F,L,V)}set(J,Q,$,Z,W,K,X,H,Y,U,G,E,N,F,L,V){let q=this.elements;return q[0]=J,q[4]=Q,q[8]=$,q[12]=Z,q[1]=W,q[5]=K,q[9]=X,q[13]=H,q[2]=Y,q[6]=U,q[10]=G,q[14]=E,q[3]=N,q[7]=F,q[11]=L,q[15]=V,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new v0().fromArray(this.elements)}copy(J){let Q=this.elements,$=J.elements;return Q[0]=$[0],Q[1]=$[1],Q[2]=$[2],Q[3]=$[3],Q[4]=$[4],Q[5]=$[5],Q[6]=$[6],Q[7]=$[7],Q[8]=$[8],Q[9]=$[9],Q[10]=$[10],Q[11]=$[11],Q[12]=$[12],Q[13]=$[13],Q[14]=$[14],Q[15]=$[15],this}copyPosition(J){let Q=this.elements,$=J.elements;return Q[12]=$[12],Q[13]=$[13],Q[14]=$[14],this}setFromMatrix3(J){let Q=J.elements;return this.set(Q[0],Q[3],Q[6],0,Q[1],Q[4],Q[7],0,Q[2],Q[5],Q[8],0,0,0,0,1),this}extractBasis(J,Q,$){if(this.determinantAffine()===0)return J.set(1,0,0),Q.set(0,1,0),$.set(0,0,1),this;return J.setFromMatrixColumn(this,0),Q.setFromMatrixColumn(this,1),$.setFromMatrixColumn(this,2),this}makeBasis(J,Q,$){return this.set(J.x,Q.x,$.x,0,J.y,Q.y,$.y,0,J.z,Q.z,$.z,0,0,0,0,1),this}extractRotation(J){if(J.determinantAffine()===0)return this.identity();let Q=this.elements,$=J.elements,Z=1/y9.setFromMatrixColumn(J,0).length(),W=1/y9.setFromMatrixColumn(J,1).length(),K=1/y9.setFromMatrixColumn(J,2).length();return Q[0]=$[0]*Z,Q[1]=$[1]*Z,Q[2]=$[2]*Z,Q[3]=0,Q[4]=$[4]*W,Q[5]=$[5]*W,Q[6]=$[6]*W,Q[7]=0,Q[8]=$[8]*K,Q[9]=$[9]*K,Q[10]=$[10]*K,Q[11]=0,Q[12]=0,Q[13]=0,Q[14]=0,Q[15]=1,this}makeRotationFromEuler(J){let Q=this.elements,$=J.x,Z=J.y,W=J.z,K=Math.cos($),X=Math.sin($),H=Math.cos(Z),Y=Math.sin(Z),U=Math.cos(W),G=Math.sin(W);if(J.order==="XYZ"){let E=K*U,N=K*G,F=X*U,L=X*G;Q[0]=H*U,Q[4]=-H*G,Q[8]=Y,Q[1]=N+F*Y,Q[5]=E-L*Y,Q[9]=-X*H,Q[2]=L-E*Y,Q[6]=F+N*Y,Q[10]=K*H}else if(J.order==="YXZ"){let E=H*U,N=H*G,F=Y*U,L=Y*G;Q[0]=E+L*X,Q[4]=F*X-N,Q[8]=K*Y,Q[1]=K*G,Q[5]=K*U,Q[9]=-X,Q[2]=N*X-F,Q[6]=L+E*X,Q[10]=K*H}else if(J.order==="ZXY"){let E=H*U,N=H*G,F=Y*U,L=Y*G;Q[0]=E-L*X,Q[4]=-K*G,Q[8]=F+N*X,Q[1]=N+F*X,Q[5]=K*U,Q[9]=L-E*X,Q[2]=-K*Y,Q[6]=X,Q[10]=K*H}else if(J.order==="ZYX"){let E=K*U,N=K*G,F=X*U,L=X*G;Q[0]=H*U,Q[4]=F*Y-N,Q[8]=E*Y+L,Q[1]=H*G,Q[5]=L*Y+E,Q[9]=N*Y-F,Q[2]=-Y,Q[6]=X*H,Q[10]=K*H}else if(J.order==="YZX"){let E=K*H,N=K*Y,F=X*H,L=X*Y;Q[0]=H*U,Q[4]=L-E*G,Q[8]=F*G+N,Q[1]=G,Q[5]=K*U,Q[9]=-X*U,Q[2]=-Y*U,Q[6]=N*G+F,Q[10]=E-L*G}else if(J.order==="XZY"){let E=K*H,N=K*Y,F=X*H,L=X*Y;Q[0]=H*U,Q[4]=-G,Q[8]=Y*U,Q[1]=E*G+L,Q[5]=K*U,Q[9]=N*G-F,Q[2]=F*G-N,Q[6]=X*U,Q[10]=L*G+E}return Q[3]=0,Q[7]=0,Q[11]=0,Q[12]=0,Q[13]=0,Q[14]=0,Q[15]=1,this}makeRotationFromQuaternion(J){return this.compose(NY,J,qY)}lookAt(J,Q,$){let Z=this.elements;if(aJ.subVectors(J,Q),aJ.lengthSq()===0)aJ.z=1;if(aJ.normalize(),s8.crossVectors($,aJ),s8.lengthSq()===0){if(Math.abs($.z)===1)aJ.x+=0.0001;else aJ.z+=0.0001;aJ.normalize(),s8.crossVectors($,aJ)}return s8.normalize(),R6.crossVectors(aJ,s8),Z[0]=s8.x,Z[4]=R6.x,Z[8]=aJ.x,Z[1]=s8.y,Z[5]=R6.y,Z[9]=aJ.y,Z[2]=s8.z,Z[6]=R6.z,Z[10]=aJ.z,this}multiply(J){return this.multiplyMatrices(this,J)}premultiply(J){return this.multiplyMatrices(J,this)}multiplyMatrices(J,Q){let $=J.elements,Z=Q.elements,W=this.elements,K=$[0],X=$[4],H=$[8],Y=$[12],U=$[1],G=$[5],E=$[9],N=$[13],F=$[2],L=$[6],V=$[10],q=$[14],O=$[3],z=$[7],_=$[11],k=$[15],C=Z[0],w=Z[4],R=Z[8],B=Z[12],T=Z[1],p=Z[5],A=Z[9],g=Z[13],i=Z[2],P=Z[6],c=Z[10],a=Z[14],x=Z[3],K0=Z[7],u=Z[11],t=Z[15];return W[0]=K*C+X*T+H*i+Y*x,W[4]=K*w+X*p+H*P+Y*K0,W[8]=K*R+X*A+H*c+Y*u,W[12]=K*B+X*g+H*a+Y*t,W[1]=U*C+G*T+E*i+N*x,W[5]=U*w+G*p+E*P+N*K0,W[9]=U*R+G*A+E*c+N*u,W[13]=U*B+G*g+E*a+N*t,W[2]=F*C+L*T+V*i+q*x,W[6]=F*w+L*p+V*P+q*K0,W[10]=F*R+L*A+V*c+q*u,W[14]=F*B+L*g+V*a+q*t,W[3]=O*C+z*T+_*i+k*x,W[7]=O*w+z*p+_*P+k*K0,W[11]=O*R+z*A+_*c+k*u,W[15]=O*B+z*g+_*a+k*t,this}multiplyScalar(J){let Q=this.elements;return Q[0]*=J,Q[4]*=J,Q[8]*=J,Q[12]*=J,Q[1]*=J,Q[5]*=J,Q[9]*=J,Q[13]*=J,Q[2]*=J,Q[6]*=J,Q[10]*=J,Q[14]*=J,Q[3]*=J,Q[7]*=J,Q[11]*=J,Q[15]*=J,this}determinant(){let J=this.elements,Q=J[0],$=J[4],Z=J[8],W=J[12],K=J[1],X=J[5],H=J[9],Y=J[13],U=J[2],G=J[6],E=J[10],N=J[14],F=J[3],L=J[7],V=J[11],q=J[15],O=H*N-Y*E,z=X*N-Y*G,_=X*E-H*G,k=K*N-Y*U,C=K*E-H*U,w=K*G-X*U;return Q*(L*O-V*z+q*_)-$*(F*O-V*k+q*C)+Z*(F*z-L*k+q*w)-W*(F*_-L*C+V*w)}determinantAffine(){let J=this.elements,Q=J[0],$=J[4],Z=J[8],W=J[1],K=J[5],X=J[9],H=J[2],Y=J[6],U=J[10];return Q*(K*U-X*Y)-$*(W*U-X*H)+Z*(W*Y-K*H)}transpose(){let J=this.elements,Q;return Q=J[1],J[1]=J[4],J[4]=Q,Q=J[2],J[2]=J[8],J[8]=Q,Q=J[6],J[6]=J[9],J[9]=Q,Q=J[3],J[3]=J[12],J[12]=Q,Q=J[7],J[7]=J[13],J[13]=Q,Q=J[11],J[11]=J[14],J[14]=Q,this}setPosition(J,Q,$){let Z=this.elements;if(J.isVector3)Z[12]=J.x,Z[13]=J.y,Z[14]=J.z;else Z[12]=J,Z[13]=Q,Z[14]=$;return this}invert(){let J=this.elements,Q=J[0],$=J[1],Z=J[2],W=J[3],K=J[4],X=J[5],H=J[6],Y=J[7],U=J[8],G=J[9],E=J[10],N=J[11],F=J[12],L=J[13],V=J[14],q=J[15],O=Q*X-$*K,z=Q*H-Z*K,_=Q*Y-W*K,k=$*H-Z*X,C=$*Y-W*X,w=Z*Y-W*H,R=U*L-G*F,B=U*V-E*F,T=U*q-N*F,p=G*V-E*L,A=G*q-N*L,g=E*q-N*V,i=O*g-z*A+_*p+k*T-C*B+w*R;if(i===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let P=1/i;return J[0]=(X*g-H*A+Y*p)*P,J[1]=(Z*A-$*g-W*p)*P,J[2]=(L*w-V*C+q*k)*P,J[3]=(E*C-G*w-N*k)*P,J[4]=(H*T-K*g-Y*B)*P,J[5]=(Q*g-Z*T+W*B)*P,J[6]=(V*_-F*w-q*z)*P,J[7]=(U*w-E*_+N*z)*P,J[8]=(K*A-X*T+Y*R)*P,J[9]=($*T-Q*A-W*R)*P,J[10]=(F*C-L*_+q*O)*P,J[11]=(G*_-U*C-N*O)*P,J[12]=(X*B-K*p-H*R)*P,J[13]=(Q*p-$*B+Z*R)*P,J[14]=(L*z-F*k-V*O)*P,J[15]=(U*k-G*z+E*O)*P,this}scale(J){let Q=this.elements,$=J.x,Z=J.y,W=J.z;return Q[0]*=$,Q[4]*=Z,Q[8]*=W,Q[1]*=$,Q[5]*=Z,Q[9]*=W,Q[2]*=$,Q[6]*=Z,Q[10]*=W,Q[3]*=$,Q[7]*=Z,Q[11]*=W,this}getMaxScaleOnAxis(){let J=this.elements,Q=J[0]*J[0]+J[1]*J[1]+J[2]*J[2],$=J[4]*J[4]+J[5]*J[5]+J[6]*J[6],Z=J[8]*J[8]+J[9]*J[9]+J[10]*J[10];return Math.sqrt(Math.max(Q,$,Z))}makeTranslation(J,Q,$){if(J.isVector3)this.set(1,0,0,J.x,0,1,0,J.y,0,0,1,J.z,0,0,0,1);else this.set(1,0,0,J,0,1,0,Q,0,0,1,$,0,0,0,1);return this}makeRotationX(J){let Q=Math.cos(J),$=Math.sin(J);return this.set(1,0,0,0,0,Q,-$,0,0,$,Q,0,0,0,0,1),this}makeRotationY(J){let Q=Math.cos(J),$=Math.sin(J);return this.set(Q,0,$,0,0,1,0,0,-$,0,Q,0,0,0,0,1),this}makeRotationZ(J){let Q=Math.cos(J),$=Math.sin(J);return this.set(Q,-$,0,0,$,Q,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(J,Q){let $=Math.cos(Q),Z=Math.sin(Q),W=1-$,K=J.x,X=J.y,H=J.z,Y=W*K,U=W*X;return this.set(Y*K+$,Y*X-Z*H,Y*H+Z*X,0,Y*X+Z*H,U*X+$,U*H-Z*K,0,Y*H-Z*X,U*H+Z*K,W*H*H+$,0,0,0,0,1),this}makeScale(J,Q,$){return this.set(J,0,0,0,0,Q,0,0,0,0,$,0,0,0,0,1),this}makeShear(J,Q,$,Z,W,K){return this.set(1,$,W,0,J,1,K,0,Q,Z,1,0,0,0,0,1),this}compose(J,Q,$){let Z=this.elements,W=Q._x,K=Q._y,X=Q._z,H=Q._w,Y=W+W,U=K+K,G=X+X,E=W*Y,N=W*U,F=W*G,L=K*U,V=K*G,q=X*G,O=H*Y,z=H*U,_=H*G,k=$.x,C=$.y,w=$.z;return Z[0]=(1-(L+q))*k,Z[1]=(N+_)*k,Z[2]=(F-z)*k,Z[3]=0,Z[4]=(N-_)*C,Z[5]=(1-(E+q))*C,Z[6]=(V+O)*C,Z[7]=0,Z[8]=(F+z)*w,Z[9]=(V-O)*w,Z[10]=(1-(E+L))*w,Z[11]=0,Z[12]=J.x,Z[13]=J.y,Z[14]=J.z,Z[15]=1,this}decompose(J,Q,$){let Z=this.elements;J.x=Z[12],J.y=Z[13],J.z=Z[14];let W=this.determinantAffine();if(W===0)return $.set(1,1,1),Q.identity(),this;let K=y9.set(Z[0],Z[1],Z[2]).length(),X=y9.set(Z[4],Z[5],Z[6]).length(),H=y9.set(Z[8],Z[9],Z[10]).length();if(W<0)K=-K;q8.copy(this);let Y=1/K,U=1/X,G=1/H;return q8.elements[0]*=Y,q8.elements[1]*=Y,q8.elements[2]*=Y,q8.elements[4]*=U,q8.elements[5]*=U,q8.elements[6]*=U,q8.elements[8]*=G,q8.elements[9]*=G,q8.elements[10]*=G,Q.setFromRotationMatrix(q8),$.x=K,$.y=X,$.z=H,this}makePerspective(J,Q,$,Z,W,K,X=2000,H=!1){let Y=this.elements,U=2*W/(Q-J),G=2*W/($-Z),E=(Q+J)/(Q-J),N=($+Z)/($-Z),F,L;if(H)F=W/(K-W),L=K*W/(K-W);else if(X===2000)F=-(K+W)/(K-W),L=-2*K*W/(K-W);else if(X===2001)F=-K/(K-W),L=-K*W/(K-W);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+X);return Y[0]=U,Y[4]=0,Y[8]=E,Y[12]=0,Y[1]=0,Y[5]=G,Y[9]=N,Y[13]=0,Y[2]=0,Y[6]=0,Y[10]=F,Y[14]=L,Y[3]=0,Y[7]=0,Y[11]=-1,Y[15]=0,this}makeOrthographic(J,Q,$,Z,W,K,X=2000,H=!1){let Y=this.elements,U=2/(Q-J),G=2/($-Z),E=-(Q+J)/(Q-J),N=-($+Z)/($-Z),F,L;if(H)F=1/(K-W),L=K/(K-W);else if(X===2000)F=-2/(K-W),L=-(K+W)/(K-W);else if(X===2001)F=-1/(K-W),L=-W/(K-W);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+X);return Y[0]=U,Y[4]=0,Y[8]=0,Y[12]=E,Y[1]=0,Y[5]=G,Y[9]=0,Y[13]=N,Y[2]=0,Y[6]=0,Y[10]=F,Y[14]=L,Y[3]=0,Y[7]=0,Y[11]=0,Y[15]=1,this}equals(J){let Q=this.elements,$=J.elements;for(let Z=0;Z<16;Z++)if(Q[Z]!==$[Z])return!1;return!0}fromArray(J,Q=0){for(let $=0;$<16;$++)this.elements[$]=J[$+Q];return this}toArray(J=[],Q=0){let $=this.elements;return J[Q]=$[0],J[Q+1]=$[1],J[Q+2]=$[2],J[Q+3]=$[3],J[Q+4]=$[4],J[Q+5]=$[5],J[Q+6]=$[6],J[Q+7]=$[7],J[Q+8]=$[8],J[Q+9]=$[9],J[Q+10]=$[10],J[Q+11]=$[11],J[Q+12]=$[12],J[Q+13]=$[13],J[Q+14]=$[14],J[Q+15]=$[15],J}}var y9=new v,q8=new v0,NY=new v(0,0,0),qY=new v(1,1,1),s8=new v,R6=new v,aJ=new v,UW=new v0,GW=new K8;class f8{constructor(J=0,Q=0,$=0,Z=f8.DEFAULT_ORDER){this.isEuler=!0,this._x=J,this._y=Q,this._z=$,this._order=Z}get x(){return this._x}set x(J){this._x=J,this._onChangeCallback()}get y(){return this._y}set y(J){this._y=J,this._onChangeCallback()}get z(){return this._z}set z(J){this._z=J,this._onChangeCallback()}get order(){return this._order}set order(J){this._order=J,this._onChangeCallback()}set(J,Q,$,Z=this._order){return this._x=J,this._y=Q,this._z=$,this._order=Z,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(J){return this._x=J._x,this._y=J._y,this._z=J._z,this._order=J._order,this._onChangeCallback(),this}setFromRotationMatrix(J,Q=this._order,$=!0){let Z=J.elements,W=Z[0],K=Z[4],X=Z[8],H=Z[1],Y=Z[5],U=Z[9],G=Z[2],E=Z[6],N=Z[10];switch(Q){case"XYZ":if(this._y=Math.asin(d0(X,-1,1)),Math.abs(X)<0.9999999)this._x=Math.atan2(-U,N),this._z=Math.atan2(-K,W);else this._x=Math.atan2(E,Y),this._z=0;break;case"YXZ":if(this._x=Math.asin(-d0(U,-1,1)),Math.abs(U)<0.9999999)this._y=Math.atan2(X,N),this._z=Math.atan2(H,Y);else this._y=Math.atan2(-G,W),this._z=0;break;case"ZXY":if(this._x=Math.asin(d0(E,-1,1)),Math.abs(E)<0.9999999)this._y=Math.atan2(-G,N),this._z=Math.atan2(-K,Y);else this._y=0,this._z=Math.atan2(H,W);break;case"ZYX":if(this._y=Math.asin(-d0(G,-1,1)),Math.abs(G)<0.9999999)this._x=Math.atan2(E,N),this._z=Math.atan2(H,W);else this._x=0,this._z=Math.atan2(-K,Y);break;case"YZX":if(this._z=Math.asin(d0(H,-1,1)),Math.abs(H)<0.9999999)this._x=Math.atan2(-U,Y),this._y=Math.atan2(-G,W);else this._x=0,this._y=Math.atan2(X,N);break;case"XZY":if(this._z=Math.asin(-d0(K,-1,1)),Math.abs(K)<0.9999999)this._x=Math.atan2(E,Y),this._y=Math.atan2(X,W);else this._x=Math.atan2(-U,N),this._y=0;break;default:C0("Euler: .setFromRotationMatrix() encountered an unknown order: "+Q)}if(this._order=Q,$===!0)this._onChangeCallback();return this}setFromQuaternion(J,Q,$){return UW.makeRotationFromQuaternion(J),this.setFromRotationMatrix(UW,Q,$)}setFromVector3(J,Q=this._order){return this.set(J.x,J.y,J.z,Q)}reorder(J){return GW.setFromEuler(this),this.setFromQuaternion(GW,J)}equals(J){return J._x===this._x&&J._y===this._y&&J._z===this._z&&J._order===this._order}fromArray(J){if(this._x=J[0],this._y=J[1],this._z=J[2],J[3]!==void 0)this._order=J[3];return this._onChangeCallback(),this}toArray(J=[],Q=0){return J[Q]=this._x,J[Q+1]=this._y,J[Q+2]=this._z,J[Q+3]=this._order,J}_onChange(J){return this._onChangeCallback=J,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}}f8.DEFAULT_ORDER="XYZ";class KQ{constructor(){this.mask=1}set(J){this.mask=(1<<J|0)>>>0}enable(J){this.mask|=1<<J|0}enableAll(){this.mask=-1}toggle(J){this.mask^=1<<J|0}disable(J){this.mask&=~(1<<J|0)}disableAll(){this.mask=0}test(J){return(this.mask&J.mask)!==0}isEnabled(J){return(this.mask&(1<<J|0))!==0}}var FY=0,EW=new v,h9=new K8,A8=new v0,L6=new v,V7=new v,OY=new v,RY=new K8,NW=new v(1,0,0),qW=new v(0,1,0),FW=new v(0,0,1),OW={type:"added"},LY={type:"removed"},f9={type:"childadded",child:null},mQ={type:"childremoved",child:null};class KJ extends m8{constructor(){super();this.isObject3D=!0,Object.defineProperty(this,"id",{value:FY++}),this.uuid=z8(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=KJ.DEFAULT_UP.clone();let J=new v,Q=new f8,$=new K8,Z=new v(1,1,1);function W(){$.setFromEuler(Q,!1)}function K(){Q.setFromQuaternion($,void 0,!1)}Q._onChange(W),$._onChange(K),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:J},rotation:{configurable:!0,enumerable:!0,value:Q},quaternion:{configurable:!0,enumerable:!0,value:$},scale:{configurable:!0,enumerable:!0,value:Z},modelViewMatrix:{value:new v0},normalMatrix:{value:new y0}}),this.matrix=new v0,this.matrixWorld=new v0,this.matrixAutoUpdate=KJ.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=KJ.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new KQ,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(J){if(this.matrixAutoUpdate)this.updateMatrix();if(this.matrix.premultiply(J),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null)this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(J){return this.quaternion.premultiply(J),this}setRotationFromAxisAngle(J,Q){this.quaternion.setFromAxisAngle(J,Q)}setRotationFromEuler(J){this.quaternion.setFromEuler(J,!0)}setRotationFromMatrix(J){this.quaternion.setFromRotationMatrix(J)}setRotationFromQuaternion(J){this.quaternion.copy(J)}rotateOnAxis(J,Q){return h9.setFromAxisAngle(J,Q),this.quaternion.multiply(h9),this}rotateOnWorldAxis(J,Q){return h9.setFromAxisAngle(J,Q),this.quaternion.premultiply(h9),this}rotateX(J){return this.rotateOnAxis(NW,J)}rotateY(J){return this.rotateOnAxis(qW,J)}rotateZ(J){return this.rotateOnAxis(FW,J)}translateOnAxis(J,Q){return EW.copy(J).applyQuaternion(this.quaternion),this.position.add(EW.multiplyScalar(Q)),this}translateX(J){return this.translateOnAxis(NW,J)}translateY(J){return this.translateOnAxis(qW,J)}translateZ(J){return this.translateOnAxis(FW,J)}localToWorld(J){return this.updateWorldMatrix(!0,!1),J.applyMatrix4(this.matrixWorld)}worldToLocal(J){return this.updateWorldMatrix(!0,!1),J.applyMatrix4(A8.copy(this.matrixWorld).invert())}lookAt(J,Q,$){if(J.isVector3)L6.copy(J);else L6.set(J,Q,$);let Z=this.parent;if(this.updateWorldMatrix(!0,!1),V7.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight)A8.lookAt(V7,L6,this.up);else A8.lookAt(L6,V7,this.up);if(this.quaternion.setFromRotationMatrix(A8),Z)A8.extractRotation(Z.matrixWorld),h9.setFromRotationMatrix(A8),this.quaternion.premultiply(h9.invert())}add(J){if(arguments.length>1){for(let Q=0;Q<arguments.length;Q++)this.add(arguments[Q]);return this}if(J===this)return j0("Object3D.add: object can't be added as a child of itself.",J),this;if(J&&J.isObject3D)J.removeFromParent(),J.parent=this,this.children.push(J),J.dispatchEvent(OW),f9.child=J,this.dispatchEvent(f9),f9.child=null;else j0("Object3D.add: object not an instance of THREE.Object3D.",J);return this}remove(J){if(arguments.length>1){for(let $=0;$<arguments.length;$++)this.remove(arguments[$]);return this}let Q=this.children.indexOf(J);if(Q!==-1)J.parent=null,this.children.splice(Q,1),J.dispatchEvent(LY),mQ.child=J,this.dispatchEvent(mQ),mQ.child=null;return this}removeFromParent(){let J=this.parent;if(J!==null)J.remove(this);return this}clear(){return this.remove(...this.children)}attach(J){if(this.updateWorldMatrix(!0,!1),A8.copy(this.matrixWorld).invert(),J.parent!==null)J.parent.updateWorldMatrix(!0,!1),A8.multiply(J.parent.matrixWorld);return J.applyMatrix4(A8),J.removeFromParent(),J.parent=this,this.children.push(J),J.updateWorldMatrix(!1,!0),J.dispatchEvent(OW),f9.child=J,this.dispatchEvent(f9),f9.child=null,this}getObjectById(J){return this.getObjectByProperty("id",J)}getObjectByName(J){return this.getObjectByProperty("name",J)}getObjectByProperty(J,Q){if(this[J]===Q)return this;for(let $=0,Z=this.children.length;$<Z;$++){let K=this.children[$].getObjectByProperty(J,Q);if(K!==void 0)return K}return}getObjectsByProperty(J,Q,$=[]){if(this[J]===Q)$.push(this);let Z=this.children;for(let W=0,K=Z.length;W<K;W++)Z[W].getObjectsByProperty(J,Q,$);return $}getWorldPosition(J){return this.updateWorldMatrix(!0,!1),J.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(J){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(V7,J,OY),J}getWorldScale(J){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(V7,RY,J),J}getWorldDirection(J){this.updateWorldMatrix(!0,!1);let Q=this.matrixWorld.elements;return J.set(Q[8],Q[9],Q[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(J){J(this);let Q=this.children;for(let $=0,Z=Q.length;$<Z;$++)Q[$].traverse(J)}traverseVisible(J){if(this.visible===!1)return;J(this);let Q=this.children;for(let $=0,Z=Q.length;$<Z;$++)Q[$].traverseVisible(J)}traverseAncestors(J){let Q=this.parent;if(Q!==null)J(Q),Q.traverseAncestors(J)}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let J=this.pivot;if(J!==null){let{x:Q,y:$,z:Z}=J,W=this.matrix.elements;W[12]+=Q-W[0]*Q-W[4]*$-W[8]*Z,W[13]+=$-W[1]*Q-W[5]*$-W[9]*Z,W[14]+=Z-W[2]*Q-W[6]*$-W[10]*Z}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(J){if(this.matrixAutoUpdate)this.updateMatrix();if(this.matrixWorldNeedsUpdate||J){if(this.matrixWorldAutoUpdate===!0)if(this.parent===null)this.matrixWorld.copy(this.matrix);else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix);this.matrixWorldNeedsUpdate=!1,J=!0}let Q=this.children;for(let $=0,Z=Q.length;$<Z;$++)Q[$].updateMatrixWorld(J)}updateWorldMatrix(J,Q,$=!1){let Z=this.parent;if(J===!0&&Z!==null)Z.updateWorldMatrix(!0,!1);if(this.matrixAutoUpdate)this.updateMatrix();if(this.matrixWorldNeedsUpdate||$){if(this.matrixWorldAutoUpdate===!0)if(this.parent===null)this.matrixWorld.copy(this.matrix);else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix);this.matrixWorldNeedsUpdate=!1,$=!0}if(Q===!0){let W=this.children;for(let K=0,X=W.length;K<X;K++)W[K].updateWorldMatrix(!1,!0,$)}}toJSON(J){let Q=J===void 0||typeof J==="string",$={};if(Q)J={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},$.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"};let Z={};if(Z.uuid=this.uuid,Z.type=this.type,Z.name=this.name,Z.castShadow=this.castShadow,Z.receiveShadow=this.receiveShadow,Z.visible=this.visible,Z.frustumCulled=this.frustumCulled,Z.renderOrder=this.renderOrder,Z.static=this.static,Z.matrixAutoUpdate=this.matrixAutoUpdate,Object.keys(this.userData).length>0)Z.userData=this.userData;if(Z.layers=this.layers.mask,Z.matrix=this.matrix.toArray(),Z.up=this.up.toArray(),this.pivot!==null)Z.pivot=this.pivot.toArray();if(this.morphTargetDictionary!==void 0)Z.morphTargetDictionary=Object.assign({},this.morphTargetDictionary);if(this.morphTargetInfluences!==void 0)Z.morphTargetInfluences=this.morphTargetInfluences.slice();if(this.isInstancedMesh){if(Z.type="InstancedMesh",Z.count=this.count,Z.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null)Z.instanceColor=this.instanceColor.toJSON()}if(this.isBatchedMesh){if(Z.type="BatchedMesh",Z.perObjectFrustumCulled=this.perObjectFrustumCulled,Z.sortObjects=this.sortObjects,Z.drawRanges=this._drawRanges,Z.reservedRanges=this._reservedRanges,Z.geometryInfo=this._geometryInfo.map((X)=>({...X,boundingBox:X.boundingBox?X.boundingBox.toJSON():void 0,boundingSphere:X.boundingSphere?X.boundingSphere.toJSON():void 0})),Z.instanceInfo=this._instanceInfo.map((X)=>({...X})),Z.availableInstanceIds=this._availableInstanceIds.slice(),Z.availableGeometryIds=this._availableGeometryIds.slice(),Z.nextIndexStart=this._nextIndexStart,Z.nextVertexStart=this._nextVertexStart,Z.geometryCount=this._geometryCount,Z.maxInstanceCount=this._maxInstanceCount,Z.maxVertexCount=this._maxVertexCount,Z.maxIndexCount=this._maxIndexCount,Z.geometryInitialized=this._geometryInitialized,Z.matricesTexture=this._matricesTexture.toJSON(J),Z.indirectTexture=this._indirectTexture.toJSON(J),this._colorsTexture!==null)Z.colorsTexture=this._colorsTexture.toJSON(J);if(this.boundingSphere!==null)Z.boundingSphere=this.boundingSphere.toJSON();if(this.boundingBox!==null)Z.boundingBox=this.boundingBox.toJSON()}function W(X,H){if(X[H.uuid]===void 0)X[H.uuid]=H.toJSON(J);return H.uuid}if(this.isScene){if(this.background){if(this.background.isColor)Z.background=this.background.toJSON();else if(this.background.isTexture)Z.background=this.background.toJSON(J).uuid}if(this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0)Z.environment=this.environment.toJSON(J).uuid}else if(this.isMesh||this.isLine||this.isPoints){Z.geometry=W(J.geometries,this.geometry);let X=this.geometry.parameters;if(X!==void 0&&X.shapes!==void 0){let H=X.shapes;if(Array.isArray(H))for(let Y=0,U=H.length;Y<U;Y++){let G=H[Y];W(J.shapes,G)}else W(J.shapes,H)}}if(this.isSkinnedMesh){if(Z.bindMode=this.bindMode,Z.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0)W(J.skeletons,this.skeleton),Z.skeleton=this.skeleton.uuid}if(this.material!==void 0)if(Array.isArray(this.material)){let X=[];for(let H=0,Y=this.material.length;H<Y;H++)X.push(W(J.materials,this.material[H]));Z.material=X}else Z.material=W(J.materials,this.material);if(this.children.length>0){Z.children=[];for(let X=0;X<this.children.length;X++)Z.children.push(this.children[X].toJSON(J).object)}if(this.animations.length>0){Z.animations=[];for(let X=0;X<this.animations.length;X++){let H=this.animations[X];Z.animations.push(W(J.animations,H))}}if(Q){let X=K(J.geometries),H=K(J.materials),Y=K(J.textures),U=K(J.images),G=K(J.shapes),E=K(J.skeletons),N=K(J.animations),F=K(J.nodes);if(X.length>0)$.geometries=X;if(H.length>0)$.materials=H;if(Y.length>0)$.textures=Y;if(U.length>0)$.images=U;if(G.length>0)$.shapes=G;if(E.length>0)$.skeletons=E;if(N.length>0)$.animations=N;if(F.length>0)$.nodes=F}return $.object=Z,$;function K(X){let H=[];for(let Y in X){let U=X[Y];delete U.metadata,H.push(U)}return H}}clone(J){return new this.constructor().copy(this,J)}copy(J,Q=!0){if(this.name=J.name,this.up.copy(J.up),this.position.copy(J.position),this.rotation.order=J.rotation.order,this.quaternion.copy(J.quaternion),this.scale.copy(J.scale),this.pivot=J.pivot!==null?J.pivot.clone():null,this.matrix.copy(J.matrix),this.matrixWorld.copy(J.matrixWorld),this.matrixAutoUpdate=J.matrixAutoUpdate,this.matrixWorldAutoUpdate=J.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=J.matrixWorldNeedsUpdate,this.layers.mask=J.layers.mask,this.visible=J.visible,this.castShadow=J.castShadow,this.receiveShadow=J.receiveShadow,this.frustumCulled=J.frustumCulled,this.renderOrder=J.renderOrder,this.static=J.static,this.animations=J.animations.slice(),this.userData=JSON.parse(JSON.stringify(J.userData)),Q===!0)for(let $=0;$<J.children.length;$++){let Z=J.children[$];this.add(Z.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}}KJ.DEFAULT_UP=new v(0,1,0);KJ.DEFAULT_MATRIX_AUTO_UPDATE=!0;KJ.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;class mJ extends KJ{constructor(){super();this.isGroup=!0,this.type="Group"}}var DY={type:"move"};class s7{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){if(this._hand===null)this._hand=new mJ,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1};return this._hand}getTargetRaySpace(){if(this._targetRay===null)this._targetRay=new mJ,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new v,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new v;return this._targetRay}getGripSpace(){if(this._grip===null)this._grip=new mJ,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new v,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new v,this._grip.eventsEnabled=!1;return this._grip}dispatchEvent(J){if(this._targetRay!==null)this._targetRay.dispatchEvent(J);if(this._grip!==null)this._grip.dispatchEvent(J);if(this._hand!==null)this._hand.dispatchEvent(J);return this}connect(J){if(J&&J.hand){let Q=this._hand;if(Q)for(let $ of J.hand.values())this._getHandJoint(Q,$)}return this.dispatchEvent({type:"connected",data:J}),this}disconnect(J){if(this.dispatchEvent({type:"disconnected",data:J}),this._targetRay!==null)this._targetRay.visible=!1;if(this._grip!==null)this._grip.visible=!1;if(this._hand!==null)this._hand.visible=!1;return this}update(J,Q,$){let Z=null,W=null,K=null,X=this._targetRay,H=this._grip,Y=this._hand;if(J&&Q.session.visibilityState!=="visible-blurred"){if(Y&&J.hand){K=!0;for(let L of J.hand.values()){let V=Q.getJointPose(L,$),q=this._getHandJoint(Y,L);if(V!==null)q.matrix.fromArray(V.transform.matrix),q.matrix.decompose(q.position,q.quaternion,q.scale),q.matrixWorldNeedsUpdate=!0,q.jointRadius=V.radius;q.visible=V!==null}let U=Y.joints["index-finger-tip"],G=Y.joints["thumb-tip"],E=U.position.distanceTo(G.position),N=0.02,F=0.005;if(Y.inputState.pinching&&E>N+F)Y.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:J.handedness,target:this});else if(!Y.inputState.pinching&&E<=N-F)Y.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:J.handedness,target:this})}else if(H!==null&&J.gripSpace){if(W=Q.getPose(J.gripSpace,$),W!==null){if(H.matrix.fromArray(W.transform.matrix),H.matrix.decompose(H.position,H.quaternion,H.scale),H.matrixWorldNeedsUpdate=!0,W.linearVelocity)H.hasLinearVelocity=!0,H.linearVelocity.copy(W.linearVelocity);else H.hasLinearVelocity=!1;if(W.angularVelocity)H.hasAngularVelocity=!0,H.angularVelocity.copy(W.angularVelocity);else H.hasAngularVelocity=!1;if(H.eventsEnabled)H.dispatchEvent({type:"gripUpdated",data:J,target:this})}}if(X!==null){if(Z=Q.getPose(J.targetRaySpace,$),Z===null&&W!==null)Z=W;if(Z!==null){if(X.matrix.fromArray(Z.transform.matrix),X.matrix.decompose(X.position,X.quaternion,X.scale),X.matrixWorldNeedsUpdate=!0,Z.linearVelocity)X.hasLinearVelocity=!0,X.linearVelocity.copy(Z.linearVelocity);else X.hasLinearVelocity=!1;if(Z.angularVelocity)X.hasAngularVelocity=!0,X.angularVelocity.copy(Z.angularVelocity);else X.hasAngularVelocity=!1;this.dispatchEvent(DY)}}}if(X!==null)X.visible=Z!==null;if(H!==null)H.visible=W!==null;if(Y!==null)Y.visible=K!==null;return this}_getHandJoint(J,Q){if(J.joints[Q.jointName]===void 0){let $=new mJ;$.matrixAutoUpdate=!1,$.visible=!1,J.joints[Q.jointName]=$,J.add($)}return J.joints[Q.jointName]}}var dK={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},i8={h:0,s:0,l:0},D6={h:0,s:0,l:0};function lQ(J,Q,$){if($<0)$+=1;if($>1)$-=1;if($<0.16666666666666666)return J+(Q-J)*6*$;if($<0.5)return Q;if($<0.6666666666666666)return J+(Q-J)*6*(0.6666666666666666-$);return J}class R0{constructor(J,Q,$){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(J,Q,$)}set(J,Q,$){if(Q===void 0&&$===void 0){let Z=J;if(Z&&Z.isColor)this.copy(Z);else if(typeof Z==="number")this.setHex(Z);else if(typeof Z==="string")this.setStyle(Z)}else this.setRGB(J,Q,$);return this}setScalar(J){return this.r=J,this.g=J,this.b=J,this}setHex(J,Q="srgb"){return J=Math.floor(J),this.r=(J>>16&255)/255,this.g=(J>>8&255)/255,this.b=(J&255)/255,g0.colorSpaceToWorking(this,Q),this}setRGB(J,Q,$,Z=g0.workingColorSpace){return this.r=J,this.g=Q,this.b=$,g0.colorSpaceToWorking(this,Z),this}setHSL(J,Q,$,Z=g0.workingColorSpace){if(J=WZ(J,1),Q=d0(Q,0,1),$=d0($,0,1),Q===0)this.r=this.g=this.b=$;else{let W=$<=0.5?$*(1+Q):$+Q-$*Q,K=2*$-W;this.r=lQ(K,W,J+0.3333333333333333),this.g=lQ(K,W,J),this.b=lQ(K,W,J-0.3333333333333333)}return g0.colorSpaceToWorking(this,Z),this}setStyle(J,Q="srgb"){function $(W){if(W===void 0)return;if(parseFloat(W)<1)C0("Color: Alpha component of "+J+" will be ignored.")}let Z;if(Z=/^(\w+)\(([^\)]*)\)/.exec(J)){let W,K=Z[1],X=Z[2];switch(K){case"rgb":case"rgba":if(W=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(X))return $(W[4]),this.setRGB(Math.min(255,parseInt(W[1],10))/255,Math.min(255,parseInt(W[2],10))/255,Math.min(255,parseInt(W[3],10))/255,Q);if(W=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(X))return $(W[4]),this.setRGB(Math.min(100,parseFloat(W[1]))/100,Math.min(100,parseFloat(W[2]))/100,Math.min(100,parseFloat(W[3]))/100,Q);break;case"hsl":case"hsla":if(W=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(X))return $(W[4]),this.setHSL(parseFloat(W[1])/360,parseFloat(W[2])/100,parseFloat(W[3])/100,Q);break;default:C0("Color: Unknown color model "+J)}}else if(Z=/^\#([A-Fa-f\d]+)$/.exec(J)){let W=Z[1],K=W.length;if(K===3)return this.setRGB(parseInt(W.charAt(0),16)/15,parseInt(W.charAt(1),16)/15,parseInt(W.charAt(2),16)/15,Q);else if(K===6)return this.setHex(parseInt(W,16),Q);else C0("Color: Invalid hex color "+J)}else if(J&&J.length>0)return this.setColorName(J,Q);return this}setColorName(J,Q="srgb"){let $=dK[J.toLowerCase()];if($!==void 0)this.setHex($,Q);else C0("Color: Unknown color "+J);return this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(J){return this.r=J.r,this.g=J.g,this.b=J.b,this}copySRGBToLinear(J){return this.r=h8(J.r),this.g=h8(J.g),this.b=h8(J.b),this}copyLinearToSRGB(J){return this.r=r9(J.r),this.g=r9(J.g),this.b=r9(J.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(J="srgb"){return g0.workingToColorSpace(hJ.copy(this),J),Math.round(d0(hJ.r*255,0,255))*65536+Math.round(d0(hJ.g*255,0,255))*256+Math.round(d0(hJ.b*255,0,255))}getHexString(J="srgb"){return("000000"+this.getHex(J).toString(16)).slice(-6)}getHSL(J,Q=g0.workingColorSpace){g0.workingToColorSpace(hJ.copy(this),Q);let{r:$,g:Z,b:W}=hJ,K=Math.max($,Z,W),X=Math.min($,Z,W),H,Y,U=(X+K)/2;if(X===K)H=0,Y=0;else{let G=K-X;switch(Y=U<=0.5?G/(K+X):G/(2-K-X),K){case $:H=(Z-W)/G+(Z<W?6:0);break;case Z:H=(W-$)/G+2;break;case W:H=($-Z)/G+4;break}H/=6}return J.h=H,J.s=Y,J.l=U,J}getRGB(J,Q=g0.workingColorSpace){return g0.workingToColorSpace(hJ.copy(this),Q),J.r=hJ.r,J.g=hJ.g,J.b=hJ.b,J}getStyle(J="srgb"){g0.workingToColorSpace(hJ.copy(this),J);let{r:Q,g:$,b:Z}=hJ;if(J!=="srgb")return`color(${J} ${Q.toFixed(3)} ${$.toFixed(3)} ${Z.toFixed(3)})`;return`rgb(${Math.round(Q*255)},${Math.round($*255)},${Math.round(Z*255)})`}offsetHSL(J,Q,$){return this.getHSL(i8),this.setHSL(i8.h+J,i8.s+Q,i8.l+$)}add(J){return this.r+=J.r,this.g+=J.g,this.b+=J.b,this}addColors(J,Q){return this.r=J.r+Q.r,this.g=J.g+Q.g,this.b=J.b+Q.b,this}addScalar(J){return this.r+=J,this.g+=J,this.b+=J,this}sub(J){return this.r=Math.max(0,this.r-J.r),this.g=Math.max(0,this.g-J.g),this.b=Math.max(0,this.b-J.b),this}multiply(J){return this.r*=J.r,this.g*=J.g,this.b*=J.b,this}multiplyScalar(J){return this.r*=J,this.g*=J,this.b*=J,this}lerp(J,Q){return this.r+=(J.r-this.r)*Q,this.g+=(J.g-this.g)*Q,this.b+=(J.b-this.b)*Q,this}lerpColors(J,Q,$){return this.r=J.r+(Q.r-J.r)*$,this.g=J.g+(Q.g-J.g)*$,this.b=J.b+(Q.b-J.b)*$,this}lerpHSL(J,Q){this.getHSL(i8),J.getHSL(D6);let $=v7(i8.h,D6.h,Q),Z=v7(i8.s,D6.s,Q),W=v7(i8.l,D6.l,Q);return this.setHSL($,Z,W),this}setFromVector3(J){return this.r=J.x,this.g=J.y,this.b=J.z,this}applyMatrix3(J){let Q=this.r,$=this.g,Z=this.b,W=J.elements;return this.r=W[0]*Q+W[3]*$+W[6]*Z,this.g=W[1]*Q+W[4]*$+W[7]*Z,this.b=W[2]*Q+W[5]*$+W[8]*Z,this}equals(J){return J.r===this.r&&J.g===this.g&&J.b===this.b}fromArray(J,Q=0){return this.r=J[Q],this.g=J[Q+1],this.b=J[Q+2],this}toArray(J=[],Q=0){return J[Q]=this.r,J[Q+1]=this.g,J[Q+2]=this.b,J}fromBufferAttribute(J,Q){return this.r=J.getX(Q),this.g=J.getY(Q),this.b=J.getZ(Q),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}}var hJ=new R0;R0.NAMES=dK;class XQ extends KJ{constructor(){super();if(this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new f8,this.environmentIntensity=1,this.environmentRotation=new f8,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__!=="undefined")__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(J,Q){return super.copy(J,Q),this.background=J.background!==null?J.background.clone():null,this.environment=J.environment!==null?J.environment.clone():null,this.fog=J.fog!==null?J.fog.clone():null,this.backgroundBlurriness=J.backgroundBlurriness,this.backgroundIntensity=J.backgroundIntensity,this.backgroundRotation.copy(J.backgroundRotation),this.environmentIntensity=J.environmentIntensity,this.environmentRotation.copy(J.environmentRotation),this.overrideMaterial=J.overrideMaterial!==null?J.overrideMaterial.clone():null,this.matrixAutoUpdate=J.matrixAutoUpdate,this}toJSON(J){let Q=super.toJSON(J);if(this.fog!==null)Q.object.fog=this.fog.toJSON();return Q.object.backgroundBlurriness=this.backgroundBlurriness,Q.object.backgroundIntensity=this.backgroundIntensity,Q.object.backgroundRotation=this.backgroundRotation.toArray(),Q.object.environmentIntensity=this.environmentIntensity,Q.object.environmentRotation=this.environmentRotation.toArray(),Q}}var F8=new v,T8=new v,dQ=new v,S8=new v,b9=new v,x9=new v,RW=new v,uQ=new v,cQ=new v,nQ=new v,sQ=new a0,iQ=new a0,oQ=new a0;class pJ{constructor(J=new v,Q=new v,$=new v){this.a=J,this.b=Q,this.c=$}static getNormal(J,Q,$,Z){Z.subVectors($,Q),F8.subVectors(J,Q),Z.cross(F8);let W=Z.lengthSq();if(W>0)return Z.multiplyScalar(1/Math.sqrt(W));return Z.set(0,0,0)}static getBarycoord(J,Q,$,Z,W){F8.subVectors(Z,Q),T8.subVectors($,Q),dQ.subVectors(J,Q);let K=F8.dot(F8),X=F8.dot(T8),H=F8.dot(dQ),Y=T8.dot(T8),U=T8.dot(dQ),G=K*Y-X*X;if(G===0)return W.set(0,0,0),null;let E=1/G,N=(Y*H-X*U)*E,F=(K*U-X*H)*E;return W.set(1-N-F,F,N)}static containsPoint(J,Q,$,Z){if(this.getBarycoord(J,Q,$,Z,S8)===null)return!1;return S8.x>=0&&S8.y>=0&&S8.x+S8.y<=1}static getInterpolation(J,Q,$,Z,W,K,X,H){if(this.getBarycoord(J,Q,$,Z,S8)===null){if(H.x=0,H.y=0,"z"in H)H.z=0;if("w"in H)H.w=0;return null}return H.setScalar(0),H.addScaledVector(W,S8.x),H.addScaledVector(K,S8.y),H.addScaledVector(X,S8.z),H}static getInterpolatedAttribute(J,Q,$,Z,W,K){return sQ.setScalar(0),iQ.setScalar(0),oQ.setScalar(0),sQ.fromBufferAttribute(J,Q),iQ.fromBufferAttribute(J,$),oQ.fromBufferAttribute(J,Z),K.setScalar(0),K.addScaledVector(sQ,W.x),K.addScaledVector(iQ,W.y),K.addScaledVector(oQ,W.z),K}static isFrontFacing(J,Q,$,Z){return F8.subVectors($,Q),T8.subVectors(J,Q),F8.cross(T8).dot(Z)<0}set(J,Q,$){return this.a.copy(J),this.b.copy(Q),this.c.copy($),this}setFromPointsAndIndices(J,Q,$,Z){return this.a.copy(J[Q]),this.b.copy(J[$]),this.c.copy(J[Z]),this}setFromAttributeAndIndices(J,Q,$,Z){return this.a.fromBufferAttribute(J,Q),this.b.fromBufferAttribute(J,$),this.c.fromBufferAttribute(J,Z),this}clone(){return new this.constructor().copy(this)}copy(J){return this.a.copy(J.a),this.b.copy(J.b),this.c.copy(J.c),this}getArea(){return F8.subVectors(this.c,this.b),T8.subVectors(this.a,this.b),F8.cross(T8).length()*0.5}getMidpoint(J){return J.addVectors(this.a,this.b).add(this.c).multiplyScalar(0.3333333333333333)}getNormal(J){return pJ.getNormal(this.a,this.b,this.c,J)}getPlane(J){return J.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(J,Q){return pJ.getBarycoord(J,this.a,this.b,this.c,Q)}getInterpolation(J,Q,$,Z,W){return pJ.getInterpolation(J,this.a,this.b,this.c,Q,$,Z,W)}containsPoint(J){return pJ.containsPoint(J,this.a,this.b,this.c)}isFrontFacing(J){return pJ.isFrontFacing(this.a,this.b,this.c,J)}intersectsBox(J){return J.intersectsTriangle(this)}closestPointToPoint(J,Q){let $=this.a,Z=this.b,W=this.c,K,X;b9.subVectors(Z,$),x9.subVectors(W,$),uQ.subVectors(J,$);let H=b9.dot(uQ),Y=x9.dot(uQ);if(H<=0&&Y<=0)return Q.copy($);cQ.subVectors(J,Z);let U=b9.dot(cQ),G=x9.dot(cQ);if(U>=0&&G<=U)return Q.copy(Z);let E=H*G-U*Y;if(E<=0&&H>=0&&U<=0&&H-U>0)return K=H/(H-U),Q.copy($).addScaledVector(b9,K);nQ.subVectors(J,W);let N=b9.dot(nQ),F=x9.dot(nQ);if(F>=0&&N<=F)return Q.copy(W);let L=N*Y-H*F;if(L<=0&&Y>=0&&F<=0)return X=Y/(Y-F),Q.copy($).addScaledVector(x9,X);let V=U*F-N*G;if(V<=0&&G-U>=0&&N-F>=0)return RW.subVectors(W,Z),X=(G-U)/(G-U+(N-F)),Q.copy(Z).addScaledVector(RW,X);let q=1/(V+L+E);return K=L*q,X=E*q,Q.copy($).addScaledVector(b9,K).addScaledVector(x9,X)}equals(J){return J.a.equals(this.a)&&J.b.equals(this.b)&&J.c.equals(this.c)}}class X8{constructor(J=new v(1/0,1/0,1/0),Q=new v(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=J,this.max=Q}set(J,Q){return this.min.copy(J),this.max.copy(Q),this}setFromArray(J){this.makeEmpty();for(let Q=0,$=J.length;Q<$;Q+=3)this.expandByPoint(O8.fromArray(J,Q));return this}setFromBufferAttribute(J){this.makeEmpty();for(let Q=0,$=J.count;Q<$;Q++)this.expandByPoint(O8.fromBufferAttribute(J,Q));return this}setFromPoints(J){this.makeEmpty();for(let Q=0,$=J.length;Q<$;Q++)this.expandByPoint(J[Q]);return this}setFromCenterAndSize(J,Q){let $=O8.copy(Q).multiplyScalar(0.5);return this.min.copy(J).sub($),this.max.copy(J).add($),this}setFromObject(J,Q=!1){return this.makeEmpty(),this.expandByObject(J,Q)}clone(){return new this.constructor().copy(this)}copy(J){return this.min.copy(J.min),this.max.copy(J.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(J){return this.isEmpty()?J.set(0,0,0):J.addVectors(this.min,this.max).multiplyScalar(0.5)}getSize(J){return this.isEmpty()?J.set(0,0,0):J.subVectors(this.max,this.min)}expandByPoint(J){return this.min.min(J),this.max.max(J),this}expandByVector(J){return this.min.sub(J),this.max.add(J),this}expandByScalar(J){return this.min.addScalar(-J),this.max.addScalar(J),this}expandByObject(J,Q=!1){J.updateWorldMatrix(!1,!1);let $=J.geometry;if($!==void 0){let W=$.getAttribute("position");if(Q===!0&&W!==void 0&&J.isInstancedMesh!==!0&&J.isBatchedMesh!==!0)for(let K=0,X=W.count;K<X;K++){if(J.isMesh===!0)J.getVertexPosition(K,O8);else O8.fromBufferAttribute(W,K);O8.applyMatrix4(J.matrixWorld),this.expandByPoint(O8)}else{if(J.boundingBox!==void 0){if(J.boundingBox===null)J.computeBoundingBox();M6.copy(J.boundingBox)}else{if($.boundingBox===null)$.computeBoundingBox();M6.copy($.boundingBox)}M6.applyMatrix4(J.matrixWorld),this.union(M6)}}let Z=J.children;for(let W=0,K=Z.length;W<K;W++)this.expandByObject(Z[W],Q);return this}containsPoint(J){return J.x>=this.min.x&&J.x<=this.max.x&&J.y>=this.min.y&&J.y<=this.max.y&&J.z>=this.min.z&&J.z<=this.max.z}containsBox(J){return this.min.x<=J.min.x&&J.max.x<=this.max.x&&this.min.y<=J.min.y&&J.max.y<=this.max.y&&this.min.z<=J.min.z&&J.max.z<=this.max.z}getParameter(J,Q){return Q.set((J.x-this.min.x)/(this.max.x-this.min.x),(J.y-this.min.y)/(this.max.y-this.min.y),(J.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(J){return J.max.x>=this.min.x&&J.min.x<=this.max.x&&J.max.y>=this.min.y&&J.min.y<=this.max.y&&J.max.z>=this.min.z&&J.min.z<=this.max.z}intersectsSphere(J){return this.clampPoint(J.center,O8),O8.distanceToSquared(J.center)<=J.radius*J.radius}intersectsPlane(J){let Q,$;if(J.normal.x>0)Q=J.normal.x*this.min.x,$=J.normal.x*this.max.x;else Q=J.normal.x*this.max.x,$=J.normal.x*this.min.x;if(J.normal.y>0)Q+=J.normal.y*this.min.y,$+=J.normal.y*this.max.y;else Q+=J.normal.y*this.max.y,$+=J.normal.y*this.min.y;if(J.normal.z>0)Q+=J.normal.z*this.min.z,$+=J.normal.z*this.max.z;else Q+=J.normal.z*this.max.z,$+=J.normal.z*this.min.z;return Q<=-J.constant&&$>=-J.constant}intersectsTriangle(J){if(this.isEmpty())return!1;this.getCenter(k7),V6.subVectors(this.max,k7),g9.subVectors(J.a,k7),p9.subVectors(J.b,k7),m9.subVectors(J.c,k7),o8.subVectors(p9,g9),a8.subVectors(m9,p9),O9.subVectors(g9,m9);let Q=[0,-o8.z,o8.y,0,-a8.z,a8.y,0,-O9.z,O9.y,o8.z,0,-o8.x,a8.z,0,-a8.x,O9.z,0,-O9.x,-o8.y,o8.x,0,-a8.y,a8.x,0,-O9.y,O9.x,0];if(!aQ(Q,g9,p9,m9,V6))return!1;if(Q=[1,0,0,0,1,0,0,0,1],!aQ(Q,g9,p9,m9,V6))return!1;return k6.crossVectors(o8,a8),Q=[k6.x,k6.y,k6.z],aQ(Q,g9,p9,m9,V6)}clampPoint(J,Q){return Q.copy(J).clamp(this.min,this.max)}distanceToPoint(J){return this.clampPoint(J,O8).distanceTo(J)}getBoundingSphere(J){if(this.isEmpty())J.makeEmpty();else this.getCenter(J.center),J.radius=this.getSize(O8).length()*0.5;return J}intersect(J){if(this.min.max(J.min),this.max.min(J.max),this.isEmpty())this.makeEmpty();return this}union(J){return this.min.min(J.min),this.max.max(J.max),this}applyMatrix4(J){if(this.isEmpty())return this;return j8[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(J),j8[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(J),j8[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(J),j8[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(J),j8[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(J),j8[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(J),j8[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(J),j8[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(J),this.setFromPoints(j8),this}translate(J){return this.min.add(J),this.max.add(J),this}equals(J){return J.min.equals(this.min)&&J.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(J){return this.min.fromArray(J.min),this.max.fromArray(J.max),this}}var j8=[new v,new v,new v,new v,new v,new v,new v,new v],O8=new v,M6=new X8,g9=new v,p9=new v,m9=new v,o8=new v,a8=new v,O9=new v,k7=new v,V6=new v,k6=new v,R9=new v;function aQ(J,Q,$,Z,W){for(let K=0,X=J.length-3;K<=X;K+=3){R9.fromArray(J,K);let H=W.x*Math.abs(R9.x)+W.y*Math.abs(R9.y)+W.z*Math.abs(R9.z),Y=Q.dot(R9),U=$.dot(R9),G=Z.dot(R9);if(Math.max(-Math.max(Y,U,G),Math.min(Y,U,G))>H)return!1}return!0}var MJ=new v,B6=new L0,MY=0;class OJ extends m8{constructor(J,Q,$=!1){super();if(Array.isArray(J))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:MY++}),this.name="",this.array=J,this.itemSize=Q,this.count=J!==void 0?J.length/Q:0,this.normalized=$,this.usage=35044,this.updateRanges=[],this.gpuType=1015,this.version=0,this._normalizationScale=J!==void 0?ZQ(J):void 0}onUploadCallback(){}set needsUpdate(J){if(J===!0)this.version++}setUsage(J){return this.usage=J,this}addUpdateRange(J,Q){this.updateRanges.push({start:J,count:Q})}clearUpdateRanges(){this.updateRanges.length=0}copy(J){return this.name=J.name,this.array=new J.array.constructor(J.array),this.itemSize=J.itemSize,this.count=J.count,this.normalized=J.normalized,this.usage=J.usage,this.gpuType=J.gpuType,this._normalizationScale=J._normalizationScale,this}copyAt(J,Q,$){J*=this.itemSize,$*=Q.itemSize;for(let Z=0,W=this.itemSize;Z<W;Z++)this.array[J+Z]=Q.array[$+Z];return this}copyArray(J){return this.array.set(J),this}applyMatrix3(J){if(this.itemSize===2)for(let Q=0,$=this.count;Q<$;Q++)B6.fromBufferAttribute(this,Q),B6.applyMatrix3(J),this.setXY(Q,B6.x,B6.y);else if(this.itemSize===3)for(let Q=0,$=this.count;Q<$;Q++)MJ.fromBufferAttribute(this,Q),MJ.applyMatrix3(J),this.setXYZ(Q,MJ.x,MJ.y,MJ.z);return this}applyMatrix4(J){for(let Q=0,$=this.count;Q<$;Q++)MJ.fromBufferAttribute(this,Q),MJ.applyMatrix4(J),this.setXYZ(Q,MJ.x,MJ.y,MJ.z);return this}applyNormalMatrix(J){for(let Q=0,$=this.count;Q<$;Q++)MJ.fromBufferAttribute(this,Q),MJ.applyNormalMatrix(J),this.setXYZ(Q,MJ.x,MJ.y,MJ.z);return this}transformDirection(J){for(let Q=0,$=this.count;Q<$;Q++)MJ.fromBufferAttribute(this,Q),MJ.transformDirection(J),this.setXYZ(Q,MJ.x,MJ.y,MJ.z);return this}set(J,Q=0){return this.array.set(J,Q),this}getComponent(J,Q){let $=this.array[J*this.itemSize+Q];if(this.normalized)$=this._denormalize($);return $}setComponent(J,Q,$){if(this.normalized)$=this._normalize($);return this.array[J*this.itemSize+Q]=$,this}getX(J){let Q=this.array[J*this.itemSize];if(this.normalized)Q=this._denormalize(Q);return Q}setX(J,Q){if(this.normalized)Q=this._normalize(Q);return this.array[J*this.itemSize]=Q,this}getY(J){let Q=this.array[J*this.itemSize+1];if(this.normalized)Q=this._denormalize(Q);return Q}setY(J,Q){if(this.normalized)Q=this._normalize(Q);return this.array[J*this.itemSize+1]=Q,this}getZ(J){let Q=this.array[J*this.itemSize+2];if(this.normalized)Q=this._denormalize(Q);return Q}setZ(J,Q){if(this.normalized)Q=this._normalize(Q);return this.array[J*this.itemSize+2]=Q,this}getW(J){let Q=this.array[J*this.itemSize+3];if(this.normalized)Q=this._denormalize(Q);return Q}setW(J,Q){if(this.normalized)Q=this._normalize(Q);return this.array[J*this.itemSize+3]=Q,this}setXY(J,Q,$){if(J*=this.itemSize,this.normalized)Q=this._normalize(Q),$=this._normalize($);return this.array[J+0]=Q,this.array[J+1]=$,this}setXYZ(J,Q,$,Z){if(J*=this.itemSize,this.normalized)Q=this._normalize(Q),$=this._normalize($),Z=this._normalize(Z);return this.array[J+0]=Q,this.array[J+1]=$,this.array[J+2]=Z,this}setXYZW(J,Q,$,Z,W){if(J*=this.itemSize,this.normalized)Q=this._normalize(Q),$=this._normalize($),Z=this._normalize(Z),W=this._normalize(W);return this.array[J+0]=Q,this.array[J+1]=$,this.array[J+2]=Z,this.array[J+3]=W,this}onUpload(J){return this.onUploadCallback=J,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let J={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return J.name=this.name,J.usage=this.usage,J.gpuType=this.gpuType,J}dispose(){this.dispatchEvent({type:"dispose"})}_denormalize(J){let Q=this._normalizationScale;return Q!==void 0?Math.max(J/Q,-1):XZ(J,this.array)}_normalize(J){let Q=this._normalizationScale;return Q!==void 0?Math.round(J*Q):HZ(J,this.array)}}class HQ extends OJ{constructor(J,Q,$){super(new Uint16Array(J),Q,$)}}class YQ extends OJ{constructor(J,Q,$){super(new Uint32Array(J),Q,$)}}class YJ extends OJ{constructor(J,Q,$){super(new Float32Array(J),Q,$)}}var VY=new X8,B7=new v,rQ=new v;class eJ{constructor(J=new v,Q=-1){this.isSphere=!0,this.center=J,this.radius=Q}set(J,Q){return this.center.copy(J),this.radius=Q,this}setFromPoints(J,Q){let $=this.center;if(Q!==void 0)$.copy(Q);else VY.setFromPoints(J).getCenter($);let Z=0;for(let W=0,K=J.length;W<K;W++)Z=Math.max(Z,$.distanceToSquared(J[W]));return this.radius=Math.sqrt(Z),this}copy(J){return this.center.copy(J.center),this.radius=J.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(J){return J.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(J){return J.distanceTo(this.center)-this.radius}intersectsSphere(J){let Q=this.radius+J.radius;return J.center.distanceToSquared(this.center)<=Q*Q}intersectsBox(J){return J.intersectsSphere(this)}intersectsPlane(J){return Math.abs(J.distanceToPoint(this.center))<=this.radius}clampPoint(J,Q){let $=this.center.distanceToSquared(J);if(Q.copy(J),$>this.radius*this.radius)Q.sub(this.center).normalize(),Q.multiplyScalar(this.radius).add(this.center);return Q}getBoundingBox(J){if(this.isEmpty())return J.makeEmpty(),J;return J.set(this.center,this.center),J.expandByScalar(this.radius),J}applyMatrix4(J){return this.center.applyMatrix4(J),this.radius=this.radius*J.getMaxScaleOnAxis(),this}translate(J){return this.center.add(J),this}expandByPoint(J){if(this.isEmpty())return this.center.copy(J),this.radius=0,this;B7.subVectors(J,this.center);let Q=B7.lengthSq();if(Q>this.radius*this.radius){let $=Math.sqrt(Q),Z=($-this.radius)*0.5;this.center.addScaledVector(B7,Z/$),this.radius+=Z}return this}union(J){if(J.isEmpty())return this;if(this.isEmpty())return this.copy(J),this;if(this.center.equals(J.center)===!0)this.radius=Math.max(this.radius,J.radius);else rQ.subVectors(J.center,this.center).setLength(J.radius),this.expandByPoint(B7.copy(J.center).add(rQ)),this.expandByPoint(B7.copy(J.center).sub(rQ));return this}equals(J){return J.center.equals(this.center)&&J.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(J){return this.radius=J.radius,this.center.fromArray(J.center),this}}var kY=0,$8=new v0,tQ=new KJ,l9=new v,rJ=new X8,z7=new X8,CJ=new v;class EJ extends m8{constructor(){super();this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:kY++}),this.uuid=z8(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(J){if(Array.isArray(J))this.index=new((nH(J))?YQ:HQ)(J,1);else this.index=J;return this}setIndirect(J,Q=0){return this.indirect=J,this.indirectOffset=Q,this}getIndirect(){return this.indirect}getAttribute(J){return this.attributes[J]}setAttribute(J,Q){return this.attributes[J]=Q,this}deleteAttribute(J){return delete this.attributes[J],this}hasAttribute(J){return this.attributes[J]!==void 0}addGroup(J,Q,$=0){this.groups.push({start:J,count:Q,materialIndex:$})}clearGroups(){this.groups=[]}setDrawRange(J,Q){this.drawRange.start=J,this.drawRange.count=Q}applyMatrix4(J){let Q=this.attributes.position;if(Q!==void 0)Q.applyMatrix4(J),Q.needsUpdate=!0;let $=this.attributes.normal;if($!==void 0){let W=new y0().getNormalMatrix(J);$.applyNormalMatrix(W),$.needsUpdate=!0}let Z=this.attributes.tangent;if(Z!==void 0)Z.transformDirection(J),Z.needsUpdate=!0;if(this.boundingBox!==null)this.computeBoundingBox();if(this.boundingSphere!==null)this.computeBoundingSphere();return this._transformed=!0,this}applyQuaternion(J){return $8.makeRotationFromQuaternion(J),this.applyMatrix4($8),this}rotateX(J){return $8.makeRotationX(J),this.applyMatrix4($8),this}rotateY(J){return $8.makeRotationY(J),this.applyMatrix4($8),this}rotateZ(J){return $8.makeRotationZ(J),this.applyMatrix4($8),this}translate(J,Q,$){return $8.makeTranslation(J,Q,$),this.applyMatrix4($8),this}scale(J,Q,$){return $8.makeScale(J,Q,$),this.applyMatrix4($8),this}lookAt(J){return tQ.lookAt(J),tQ.updateMatrix(),this.applyMatrix4(tQ.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(l9).negate(),this.translate(l9.x,l9.y,l9.z),this}setFromPoints(J){let Q=this.getAttribute("position");if(Q===void 0){let $=[];for(let Z=0,W=J.length;Z<W;Z++){let K=J[Z];$.push(K.x,K.y,K.z||0)}this.setAttribute("position",new YJ($,3))}else{let $=Math.min(J.length,Q.count);for(let Z=0;Z<$;Z++){let W=J[Z];Q.setXYZ(Z,W.x,W.y,W.z||0)}if(J.length>Q.count)C0("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry.");Q.needsUpdate=!0}return this}computeBoundingBox(){if(this.boundingBox===null)this.boundingBox=new X8;let J=this.attributes.position,Q=this.morphAttributes.position;if(J&&J.isGLBufferAttribute){j0("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new v(-1/0,-1/0,-1/0),new v(1/0,1/0,1/0));return}if(J!==void 0){if(this.boundingBox.setFromBufferAttribute(J),Q)for(let $=0,Z=Q.length;$<Z;$++){let W=Q[$];if(rJ.setFromBufferAttribute(W),this.morphTargetsRelative)CJ.addVectors(this.boundingBox.min,rJ.min),this.boundingBox.expandByPoint(CJ),CJ.addVectors(this.boundingBox.max,rJ.max),this.boundingBox.expandByPoint(CJ);else this.boundingBox.expandByPoint(rJ.min),this.boundingBox.expandByPoint(rJ.max)}}else this.boundingBox.makeEmpty();if(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))j0('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){if(this.boundingSphere===null)this.boundingSphere=new eJ;let J=this.attributes.position,Q=this.morphAttributes.position;if(J&&J.isGLBufferAttribute){j0("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new v,1/0);return}if(J){let $=this.boundingSphere.center;if(rJ.setFromBufferAttribute(J),Q)for(let W=0,K=Q.length;W<K;W++){let X=Q[W];if(z7.setFromBufferAttribute(X),this.morphTargetsRelative)CJ.addVectors(rJ.min,z7.min),rJ.expandByPoint(CJ),CJ.addVectors(rJ.max,z7.max),rJ.expandByPoint(CJ);else rJ.expandByPoint(z7.min),rJ.expandByPoint(z7.max)}rJ.getCenter($);let Z=0;for(let W=0,K=J.count;W<K;W++)CJ.fromBufferAttribute(J,W),Z=Math.max(Z,$.distanceToSquared(CJ));if(Q)for(let W=0,K=Q.length;W<K;W++){let X=Q[W],H=this.morphTargetsRelative;for(let Y=0,U=X.count;Y<U;Y++){if(CJ.fromBufferAttribute(X,Y),H)l9.fromBufferAttribute(J,Y),CJ.add(l9);Z=Math.max(Z,$.distanceToSquared(CJ))}}if(this.boundingSphere.radius=Math.sqrt(Z),isNaN(this.boundingSphere.radius))j0('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let J=this.index,Q=this.attributes;if(J===null||Q.position===void 0||Q.normal===void 0||Q.uv===void 0){j0("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let{position:$,normal:Z,uv:W}=Q,K=this.getAttribute("tangent");if(K===void 0||K.count!==$.count)K=new OJ(new Float32Array(4*$.count),4),this.setAttribute("tangent",K);let X=[],H=[],Y=new Uint8Array($.count);for(let B=0;B<$.count;B++)X[B]=new v,H[B]=new v;let U=new v,G=new v,E=new v,N=new L0,F=new L0,L=new L0,V=new v,q=new v;function O(B,T,p){Y[B]=Y[T]=Y[p]=1,U.fromBufferAttribute($,B),G.fromBufferAttribute($,T),E.fromBufferAttribute($,p),N.fromBufferAttribute(W,B),F.fromBufferAttribute(W,T),L.fromBufferAttribute(W,p),G.sub(U),E.sub(U),F.sub(N),L.sub(N);let A=1/(F.x*L.y-L.x*F.y);if(!isFinite(A))return;V.copy(G).multiplyScalar(L.y).addScaledVector(E,-F.y).multiplyScalar(A),q.copy(E).multiplyScalar(F.x).addScaledVector(G,-L.x).multiplyScalar(A),X[B].add(V),X[T].add(V),X[p].add(V),H[B].add(q),H[T].add(q),H[p].add(q)}let z=this.groups;if(z.length===0)z=[{start:0,count:J.count}];for(let B=0,T=z.length;B<T;++B){let p=z[B],A=p.start,g=p.count;for(let i=A,P=A+g;i<P;i+=3)O(J.getX(i+0),J.getX(i+1),J.getX(i+2))}let _=new v,k=new v,C=new v,w=new v;function R(B){C.fromBufferAttribute(Z,B),w.copy(C);let T=X[B];_.copy(T),_.sub(C.multiplyScalar(C.dot(T))).normalize(),k.crossVectors(w,T);let A=k.dot(H[B])<0?-1:1;K.setXYZW(B,_.x,_.y,_.z,A)}for(let B=0,T=$.count;B<T;++B)if(Y[B])R(B);this._transformed=!0}computeVertexNormals(){let J=this.index,Q=this.getAttribute("position");if(Q!==void 0){let $=this.getAttribute("normal");if($===void 0||$.count!==Q.count)$=new OJ(new Float32Array(Q.count*3),3),this.setAttribute("normal",$);else for(let E=0,N=$.count;E<N;E++)$.setXYZ(E,0,0,0);let Z=new v,W=new v,K=new v,X=new v,H=new v,Y=new v,U=new v,G=new v;if(J)for(let E=0,N=J.count;E<N;E+=3){let F=J.getX(E+0),L=J.getX(E+1),V=J.getX(E+2);Z.fromBufferAttribute(Q,F),W.fromBufferAttribute(Q,L),K.fromBufferAttribute(Q,V),U.subVectors(K,W),G.subVectors(Z,W),U.cross(G),X.fromBufferAttribute($,F),H.fromBufferAttribute($,L),Y.fromBufferAttribute($,V),X.add(U),H.add(U),Y.add(U),$.setXYZ(F,X.x,X.y,X.z),$.setXYZ(L,H.x,H.y,H.z),$.setXYZ(V,Y.x,Y.y,Y.z)}else for(let E=0,N=Q.count;E<N;E+=3)Z.fromBufferAttribute(Q,E+0),W.fromBufferAttribute(Q,E+1),K.fromBufferAttribute(Q,E+2),U.subVectors(K,W),G.subVectors(Z,W),U.cross(G),$.setXYZ(E+0,U.x,U.y,U.z),$.setXYZ(E+1,U.x,U.y,U.z),$.setXYZ(E+2,U.x,U.y,U.z);this.normalizeNormals(),$.needsUpdate=!0}}normalizeNormals(){let J=this.attributes.normal;for(let Q=0,$=J.count;Q<$;Q++)CJ.fromBufferAttribute(J,Q),CJ.normalize(),J.setXYZ(Q,CJ.x,CJ.y,CJ.z)}toNonIndexed(){function J(X,H){let{array:Y,itemSize:U,normalized:G}=X,E=new Y.constructor(H.length*U),N=0,F=0;for(let L=0,V=H.length;L<V;L++){if(X.isInterleavedBufferAttribute)N=H[L]*X.data.stride+X.offset;else N=H[L]*U;for(let q=0;q<U;q++)E[F++]=Y[N++]}return new OJ(E,U,G)}if(this.index===null)return C0("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let Q=new EJ,$=this.index.array,Z=this.attributes;for(let X in Z){let H=Z[X],Y=J(H,$);Q.setAttribute(X,Y)}let W=this.morphAttributes;for(let X in W){let H=[],Y=W[X];for(let U=0,G=Y.length;U<G;U++){let E=Y[U],N=J(E,$);H.push(N)}Q.morphAttributes[X]=H}Q.morphTargetsRelative=this.morphTargetsRelative;let K=this.groups;for(let X=0,H=K.length;X<H;X++){let Y=K[X];Q.addGroup(Y.start,Y.count,Y.materialIndex)}return Q}toJSON(){let J={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(J.uuid=this.uuid,J.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,J.name=this.name,Object.keys(this.userData).length>0)J.userData=this.userData;if(this.parameters!==void 0&&this._transformed!==!0){let H=this.parameters;for(let Y in H)if(H[Y]!==void 0)J[Y]=H[Y];return J}J.data={attributes:{}};let Q=this.index;if(Q!==null)J.data.index={type:Q.array.constructor.name,array:Array.prototype.slice.call(Q.array)};let $=this.attributes;for(let H in $){let Y=$[H];J.data.attributes[H]=Y.toJSON(J.data)}let Z={},W=!1;for(let H in this.morphAttributes){let Y=this.morphAttributes[H],U=[];for(let G=0,E=Y.length;G<E;G++){let N=Y[G];U.push(N.toJSON(J.data))}if(U.length>0)Z[H]=U,W=!0}if(W)J.data.morphAttributes=Z,J.data.morphTargetsRelative=this.morphTargetsRelative;let K=this.groups;if(K.length>0)J.data.groups=JSON.parse(JSON.stringify(K));let X=this.boundingSphere;if(X!==null)J.data.boundingSphere=X.toJSON();return J}clone(){return new this.constructor().copy(this)}copy(J){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let Q={};this.name=J.name;let $=J.index;if($!==null)this.setIndex($.clone());let Z=J.attributes;for(let Y in Z){let U=Z[Y];this.setAttribute(Y,U.clone(Q))}let W=J.morphAttributes;for(let Y in W){let U=[],G=W[Y];for(let E=0,N=G.length;E<N;E++)U.push(G[E].clone(Q));this.morphAttributes[Y]=U}this.morphTargetsRelative=J.morphTargetsRelative;let K=J.groups;for(let Y=0,U=K.length;Y<U;Y++){let G=K[Y];this.addGroup(G.start,G.count,G.materialIndex)}let X=J.boundingBox;if(X!==null)this.boundingBox=X.clone();let H=J.boundingSphere;if(H!==null)this.boundingSphere=H.clone();return this.drawRange.start=J.drawRange.start,this.drawRange.count=J.drawRange.count,this.userData=J.userData,this._transformed=J._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}}class Y7{constructor(J,Q){this.isInterleavedBuffer=!0,this.array=J,this.stride=Q,this.count=J!==void 0?J.length/Q:0,this.usage=35044,this.updateRanges=[],this.version=0,this.uuid=z8()}onUploadCallback(){}set needsUpdate(J){if(J===!0)this.version++}setUsage(J){return this.usage=J,this}addUpdateRange(J,Q){this.updateRanges.push({start:J,count:Q})}clearUpdateRanges(){this.updateRanges.length=0}copy(J){return this.array=new J.array.constructor(J.array),this.count=J.count,this.stride=J.stride,this.usage=J.usage,this}copyAt(J,Q,$){J*=this.stride,$*=Q.stride;for(let Z=0,W=this.stride;Z<W;Z++)this.array[J+Z]=Q.array[$+Z];return this}set(J,Q=0){return this.array.set(J,Q),this}clone(J){if(J.arrayBuffers===void 0)J.arrayBuffers={};let Q=LW(this.array);if(J.arrayBuffers[Q]===void 0)J.arrayBuffers[Q]=this.array.slice(0).buffer;let $=new this.array.constructor(J.arrayBuffers[Q]),Z=new this.constructor($,this.stride);return Z.setUsage(this.usage),Z}onUpload(J){return this.onUploadCallback=J,this}toJSON(J){if(J.arrayBuffers===void 0)J.arrayBuffers={};let Q=LW(this.array);if(J.arrayBuffers[Q]===void 0)J.arrayBuffers[Q]=Array.from(new Uint32Array(this.array.slice(0).buffer));let $={uuid:this.uuid,buffer:Q,type:this.array.constructor.name,stride:this.stride};return $.usage=this.usage,$}}function LW(J){if(J.buffer._uuid===void 0)J.buffer._uuid=z8();if(J.byteOffset===0&&J.byteLength===J.buffer.byteLength)return J.buffer._uuid;return J.buffer._uuid+":"+J.byteOffset+":"+J.byteLength}var gJ=new v;class e8{constructor(J,Q,$,Z=!1){this.isInterleavedBufferAttribute=!0,this.name="",this.data=J,this.itemSize=Q,this.offset=$,this.normalized=Z,this._normalizationScale=J!==void 0?ZQ(J.array):void 0}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(J){this.data.needsUpdate=J}applyMatrix4(J){for(let Q=0,$=this.data.count;Q<$;Q++)gJ.fromBufferAttribute(this,Q),gJ.applyMatrix4(J),this.setXYZ(Q,gJ.x,gJ.y,gJ.z);return this}applyNormalMatrix(J){for(let Q=0,$=this.count;Q<$;Q++)gJ.fromBufferAttribute(this,Q),gJ.applyNormalMatrix(J),this.setXYZ(Q,gJ.x,gJ.y,gJ.z);return this}transformDirection(J){for(let Q=0,$=this.count;Q<$;Q++)gJ.fromBufferAttribute(this,Q),gJ.transformDirection(J),this.setXYZ(Q,gJ.x,gJ.y,gJ.z);return this}getComponent(J,Q){let $=this.array[J*this.data.stride+this.offset+Q];if(this.normalized)$=this._denormalize($);return $}setComponent(J,Q,$){if(this.normalized)$=this._normalize($);return this.data.array[J*this.data.stride+this.offset+Q]=$,this}setX(J,Q){if(this.normalized)Q=this._normalize(Q);return this.data.array[J*this.data.stride+this.offset]=Q,this}setY(J,Q){if(this.normalized)Q=this._normalize(Q);return this.data.array[J*this.data.stride+this.offset+1]=Q,this}setZ(J,Q){if(this.normalized)Q=this._normalize(Q);return this.data.array[J*this.data.stride+this.offset+2]=Q,this}setW(J,Q){if(this.normalized)Q=this._normalize(Q);return this.data.array[J*this.data.stride+this.offset+3]=Q,this}getX(J){let Q=this.data.array[J*this.data.stride+this.offset];if(this.normalized)Q=this._denormalize(Q);return Q}getY(J){let Q=this.data.array[J*this.data.stride+this.offset+1];if(this.normalized)Q=this._denormalize(Q);return Q}getZ(J){let Q=this.data.array[J*this.data.stride+this.offset+2];if(this.normalized)Q=this._denormalize(Q);return Q}getW(J){let Q=this.data.array[J*this.data.stride+this.offset+3];if(this.normalized)Q=this._denormalize(Q);return Q}setXY(J,Q,$){if(J=J*this.data.stride+this.offset,this.normalized)Q=this._normalize(Q),$=this._normalize($);return this.data.array[J+0]=Q,this.data.array[J+1]=$,this}setXYZ(J,Q,$,Z){if(J=J*this.data.stride+this.offset,this.normalized)Q=this._normalize(Q),$=this._normalize($),Z=this._normalize(Z);return this.data.array[J+0]=Q,this.data.array[J+1]=$,this.data.array[J+2]=Z,this}setXYZW(J,Q,$,Z,W){if(J=J*this.data.stride+this.offset,this.normalized)Q=this._normalize(Q),$=this._normalize($),Z=this._normalize(Z),W=this._normalize(W);return this.data.array[J+0]=Q,this.data.array[J+1]=$,this.data.array[J+2]=Z,this.data.array[J+3]=W,this}clone(J){if(J===void 0){y7("InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.");let Q=[];for(let $=0;$<this.count;$++){let Z=$*this.data.stride+this.offset;for(let W=0;W<this.itemSize;W++)Q.push(this.data.array[Z+W])}return new OJ(new this.array.constructor(Q),this.itemSize,this.normalized)}else{if(J.interleavedBuffers===void 0)J.interleavedBuffers={};if(J.interleavedBuffers[this.data.uuid]===void 0)J.interleavedBuffers[this.data.uuid]=this.data.clone(J);return new e8(J.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}}toJSON(J){if(J===void 0){y7("InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.");let Q=[];for(let $=0;$<this.count;$++){let Z=$*this.data.stride+this.offset;for(let W=0;W<this.itemSize;W++)Q.push(this.data.array[Z+W])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:Q,normalized:this.normalized}}else{if(J.interleavedBuffers===void 0)J.interleavedBuffers={};if(J.interleavedBuffers[this.data.uuid]===void 0)J.interleavedBuffers[this.data.uuid]=this.data.toJSON(J);return{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}}_denormalize(J){let Q=this._normalizationScale;return Q!==void 0?Math.max(J/Q,-1):XZ(J,this.data.array)}_normalize(J){let Q=this._normalizationScale;return Q!==void 0?Math.round(J*Q):HZ(J,this.data.array)}}var eQ=new v,BY=new v,zY=new y0;class Z8{constructor(J=new v(1,0,0),Q=0){this.isPlane=!0,this.normal=J,this.constant=Q}set(J,Q){return this.normal.copy(J),this.constant=Q,this}setComponents(J,Q,$,Z){return this.normal.set(J,Q,$),this.constant=Z,this}setFromNormalAndCoplanarPoint(J,Q){return this.normal.copy(J),this.constant=-Q.dot(this.normal),this}setFromCoplanarPoints(J,Q,$){let Z=eQ.subVectors($,Q).cross(BY.subVectors(J,Q)).normalize();return this.setFromNormalAndCoplanarPoint(Z,J),this}copy(J){return this.normal.copy(J.normal),this.constant=J.constant,this}normalize(){let J=1/this.normal.length();return this.normal.multiplyScalar(J),this.constant*=J,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(J){return this.normal.dot(J)+this.constant}distanceToSphere(J){return this.distanceToPoint(J.center)-J.radius}projectPoint(J,Q){return Q.copy(J).addScaledVector(this.normal,-this.distanceToPoint(J))}intersectLine(J,Q,$=!0){let Z=J.delta(eQ),W=this.normal.dot(Z);if(W===0){if(this.distanceToPoint(J.start)===0)return Q.copy(J.start);return null}let K=-(J.start.dot(this.normal)+this.constant)/W;if($===!0&&(K<0||K>1))return null;return Q.copy(J.start).addScaledVector(Z,K)}intersectsLine(J){let Q=this.distanceToPoint(J.start),$=this.distanceToPoint(J.end);return Q<0&&$>0||$<0&&Q>0}intersectsBox(J){return J.intersectsPlane(this)}intersectsSphere(J){return J.intersectsPlane(this)}coplanarPoint(J){return J.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(J,Q){let $=Q||zY.getNormalMatrix(J),Z=this.coplanarPoint(eQ).applyMatrix4(J),W=this.normal.applyMatrix3($).normalize();return this.constant=-Z.dot(W),this}translate(J){return this.constant-=J.dot(this.normal),this}equals(J){return J.normal.equals(this.normal)&&J.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(J){return this.normal.fromArray(J.normal),this.constant=J.constant,this}}var _Y=0;class sJ extends m8{constructor(){super();this.isMaterial=!0,Object.defineProperty(this,"id",{value:_Y++}),this.uuid=z8(),this.name="",this.type="Material",this.blending=1,this.side=0,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=204,this.blendDst=205,this.blendEquation=100,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new R0(0,0,0),this.blendAlpha=0,this.depthFunc=3,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=519,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=7680,this.stencilZFail=7680,this.stencilZPass=7680,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(J){if(this._alphaTest>0!==J>0)this.version++;this._alphaTest=J}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(J){if(J===void 0)return;for(let Q in J){let $=J[Q];if($===void 0){C0(`Material: parameter '${Q}' has value of undefined.`);continue}let Z=this[Q];if(Z===void 0){C0(`Material: '${Q}' is not a property of THREE.${this.type}.`);continue}if(Z&&Z.isColor)Z.set($);else if(Z&&Z.isVector2&&($&&$.isVector2)||Z&&Z.isEuler&&($&&$.isEuler)||Z&&Z.isVector3&&($&&$.isVector3))Z.copy($);else this[Q]=$}}toJSON(J){let Q=J===void 0||typeof J==="string";if(Q)J={textures:{},images:{}};let $={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};if($.uuid=this.uuid,$.type=this.type,$.blending=this.blending,$.side=this.side,$.shadowSide=this.shadowSide,$.vertexColors=this.vertexColors,$.opacity=this.opacity,$.transparent=this.transparent,$.blendSrc=this.blendSrc,$.blendDst=this.blendDst,$.blendEquation=this.blendEquation,$.blendSrcAlpha=this.blendSrcAlpha,$.blendDstAlpha=this.blendDstAlpha,$.blendEquationAlpha=this.blendEquationAlpha,$.blendColor=this.blendColor.getHex(),$.blendAlpha=this.blendAlpha,$.depthFunc=this.depthFunc,$.depthTest=this.depthTest,$.depthWrite=this.depthWrite,$.colorWrite=this.colorWrite,$.clipIntersection=this.clipIntersection,$.clipShadows=this.clipShadows,$.stencilWriteMask=this.stencilWriteMask,$.stencilFunc=this.stencilFunc,$.stencilRef=this.stencilRef,$.stencilFuncMask=this.stencilFuncMask,$.stencilFail=this.stencilFail,$.stencilZFail=this.stencilZFail,$.stencilZPass=this.stencilZPass,$.stencilWrite=this.stencilWrite,$.polygonOffset=this.polygonOffset,$.polygonOffsetFactor=this.polygonOffsetFactor,$.polygonOffsetUnits=this.polygonOffsetUnits,$.dithering=this.dithering,$.alphaTest=this.alphaTest,$.alphaHash=this.alphaHash,$.alphaToCoverage=this.alphaToCoverage,$.premultipliedAlpha=this.premultipliedAlpha,$.forceSinglePass=this.forceSinglePass,$.allowOverride=this.allowOverride,$.visible=this.visible,$.toneMapped=this.toneMapped,$.name=this.name,this.color&&this.color.isColor)$.color=this.color.getHex();if(this.roughness!==void 0)$.roughness=this.roughness;if(this.metalness!==void 0)$.metalness=this.metalness;if(this.sheen!==void 0)$.sheen=this.sheen;if(this.sheenColor&&this.sheenColor.isColor)$.sheenColor=this.sheenColor.getHex();if(this.sheenRoughness!==void 0)$.sheenRoughness=this.sheenRoughness;if(this.emissive&&this.emissive.isColor)$.emissive=this.emissive.getHex();if(this.emissiveIntensity!==void 0)$.emissiveIntensity=this.emissiveIntensity;if(this.specular&&this.specular.isColor)$.specular=this.specular.getHex();if(this.specularIntensity!==void 0)$.specularIntensity=this.specularIntensity;if(this.specularColor&&this.specularColor.isColor)$.specularColor=this.specularColor.getHex();if(this.shininess!==void 0)$.shininess=this.shininess;if(this.clearcoat!==void 0)$.clearcoat=this.clearcoat;if(this.clearcoatRoughness!==void 0)$.clearcoatRoughness=this.clearcoatRoughness;if(this.diffuseRoughness!==void 0)$.diffuseRoughness=this.diffuseRoughness;if(this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture)$.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(J).uuid;if(this.clearcoatMap&&this.clearcoatMap.isTexture)$.clearcoatMap=this.clearcoatMap.toJSON(J).uuid;if(this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture)$.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(J).uuid;if(this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture)$.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(J).uuid,$.clearcoatNormalScale=this.clearcoatNormalScale.toArray();if(this.sheenColorMap&&this.sheenColorMap.isTexture)$.sheenColorMap=this.sheenColorMap.toJSON(J).uuid;if(this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture)$.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(J).uuid;if(this.dispersion!==void 0)$.dispersion=this.dispersion;if(this.retroreflectivity!==void 0)$.retroreflectivity=this.retroreflectivity;if(this.iridescence!==void 0)$.iridescence=this.iridescence;if(this.iridescenceIOR!==void 0)$.iridescenceIOR=this.iridescenceIOR;if(this.iridescenceThicknessMinimum!==void 0)$.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum;if(this.iridescenceThicknessMaximum!==void 0)$.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum;if(this.iridescenceMap&&this.iridescenceMap.isTexture)$.iridescenceMap=this.iridescenceMap.toJSON(J).uuid;if(this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture)$.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(J).uuid;if(this.anisotropy!==void 0)$.anisotropy=this.anisotropy;if(this.anisotropyRotation!==void 0)$.anisotropyRotation=this.anisotropyRotation;if(this.anisotropyMap&&this.anisotropyMap.isTexture)$.anisotropyMap=this.anisotropyMap.toJSON(J).uuid;if(this.map&&this.map.isTexture)$.map=this.map.toJSON(J).uuid;if(this.matcap&&this.matcap.isTexture)$.matcap=this.matcap.toJSON(J).uuid;if(this.alphaMap&&this.alphaMap.isTexture)$.alphaMap=this.alphaMap.toJSON(J).uuid;if(this.lightMap&&this.lightMap.isTexture)$.lightMap=this.lightMap.toJSON(J).uuid,$.lightMapIntensity=this.lightMapIntensity;if(this.aoMap&&this.aoMap.isTexture)$.aoMap=this.aoMap.toJSON(J).uuid,$.aoMapIntensity=this.aoMapIntensity;if(this.bumpMap&&this.bumpMap.isTexture)$.bumpMap=this.bumpMap.toJSON(J).uuid,$.bumpScale=this.bumpScale;if(this.normalMap&&this.normalMap.isTexture)$.normalMap=this.normalMap.toJSON(J).uuid,$.normalMapType=this.normalMapType,$.normalScale=this.normalScale.toArray();if(this.displacementMap&&this.displacementMap.isTexture)$.displacementMap=this.displacementMap.toJSON(J).uuid,$.displacementScale=this.displacementScale,$.displacementBias=this.displacementBias;if(this.roughnessMap&&this.roughnessMap.isTexture)$.roughnessMap=this.roughnessMap.toJSON(J).uuid;if(this.metalnessMap&&this.metalnessMap.isTexture)$.metalnessMap=this.metalnessMap.toJSON(J).uuid;if(this.emissiveMap&&this.emissiveMap.isTexture)$.emissiveMap=this.emissiveMap.toJSON(J).uuid;if(this.specularMap&&this.specularMap.isTexture)$.specularMap=this.specularMap.toJSON(J).uuid;if(this.specularIntensityMap&&this.specularIntensityMap.isTexture)$.specularIntensityMap=this.specularIntensityMap.toJSON(J).uuid;if(this.specularColorMap&&this.specularColorMap.isTexture)$.specularColorMap=this.specularColorMap.toJSON(J).uuid;if(this.envMap&&this.envMap.isTexture){if($.envMap=this.envMap.toJSON(J).uuid,this.combine!==void 0)$.combine=this.combine}if(this.envMapRotation!==void 0)$.envMapRotation=this.envMapRotation.toArray();if(this.envMapIntensity!==void 0)$.envMapIntensity=this.envMapIntensity;if(this.reflectivity!==void 0)$.reflectivity=this.reflectivity;if(this.refractionRatio!==void 0)$.refractionRatio=this.refractionRatio;if(this.gradientMap&&this.gradientMap.isTexture)$.gradientMap=this.gradientMap.toJSON(J).uuid;if(this.transmission!==void 0)$.transmission=this.transmission;if(this.transmissionMap&&this.transmissionMap.isTexture)$.transmissionMap=this.transmissionMap.toJSON(J).uuid;if(this.thickness!==void 0)$.thickness=this.thickness;if(this.thicknessMap&&this.thicknessMap.isTexture)$.thicknessMap=this.thicknessMap.toJSON(J).uuid;if(this.attenuationDistance!==void 0)$.attenuationDistance=this.attenuationDistance;if(this.attenuationColor!==void 0)$.attenuationColor=this.attenuationColor.getHex();if(this.size!==void 0)$.size=this.size;if(this.sizeAttenuation!==void 0)$.sizeAttenuation=this.sizeAttenuation;if(Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0)$.clippingPlanes=this.clippingPlanes.map((W)=>W.toJSON());if(this.rotation!==void 0)$.rotation=this.rotation;if(this.depthPacking!==void 0)$.depthPacking=this.depthPacking;if(this.linewidth!==void 0)$.linewidth=this.linewidth;if(this.linecap!==void 0)$.linecap=this.linecap;if(this.linejoin!==void 0)$.linejoin=this.linejoin;if(this.dashSize!==void 0)$.dashSize=this.dashSize;if(this.gapSize!==void 0)$.gapSize=this.gapSize;if(this.scale!==void 0)$.scale=this.scale;if(this.wireframe!==void 0)$.wireframe=this.wireframe;if(this.wireframeLinewidth!==void 0)$.wireframeLinewidth=this.wireframeLinewidth;if(this.wireframeLinecap!==void 0)$.wireframeLinecap=this.wireframeLinecap;if(this.wireframeLinejoin!==void 0)$.wireframeLinejoin=this.wireframeLinejoin;if(this.flatShading!==void 0)$.flatShading=this.flatShading;if(this.fog!==void 0)$.fog=this.fog;if(Object.keys(this.userData).length>0)$.userData=this.userData;function Z(W){let K=[];for(let X in W){let H=W[X];delete H.metadata,K.push(H)}return K}if(Q){let W=Z(J.textures),K=Z(J.images);if(W.length>0)$.textures=W;if(K.length>0)$.images=K}return $}fromJSON(J,Q){if(J.uuid!==void 0)this.uuid=J.uuid;if(J.name!==void 0)this.name=J.name;if(J.color!==void 0&&this.color!==void 0)this.color.setHex(J.color);if(J.roughness!==void 0)this.roughness=J.roughness;if(J.metalness!==void 0)this.metalness=J.metalness;if(J.sheen!==void 0)this.sheen=J.sheen;if(J.sheenColor!==void 0)this.sheenColor=new R0().setHex(J.sheenColor);if(J.sheenRoughness!==void 0)this.sheenRoughness=J.sheenRoughness;if(J.emissive!==void 0&&this.emissive!==void 0)this.emissive.setHex(J.emissive);if(J.specular!==void 0&&this.specular!==void 0)this.specular.setHex(J.specular);if(J.specularIntensity!==void 0)this.specularIntensity=J.specularIntensity;if(J.specularColor!==void 0&&this.specularColor!==void 0)this.specularColor.setHex(J.specularColor);if(J.shininess!==void 0)this.shininess=J.shininess;if(J.clearcoat!==void 0)this.clearcoat=J.clearcoat;if(J.clearcoatRoughness!==void 0)this.clearcoatRoughness=J.clearcoatRoughness;if(J.diffuseRoughness!==void 0)this.diffuseRoughness=J.diffuseRoughness;if(J.dispersion!==void 0)this.dispersion=J.dispersion;if(J.retroreflectivity!==void 0)this.retroreflectivity=J.retroreflectivity;if(J.iridescence!==void 0)this.iridescence=J.iridescence;if(J.iridescenceIOR!==void 0)this.iridescenceIOR=J.iridescenceIOR;if(J.iridescenceThicknessMinimum!==void 0)this.iridescenceThicknessMinimum=J.iridescenceThicknessMinimum;if(J.iridescenceThicknessMaximum!==void 0)this.iridescenceThicknessMaximum=J.iridescenceThicknessMaximum;if(J.iridescenceThicknessRange!==void 0)this.iridescenceThicknessMinimum=J.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=J.iridescenceThicknessRange[1];if(J.transmission!==void 0)this.transmission=J.transmission;if(J.thickness!==void 0)this.thickness=J.thickness;if(J.attenuationDistance!==void 0)this.attenuationDistance=J.attenuationDistance;if(J.attenuationColor!==void 0&&this.attenuationColor!==void 0)this.attenuationColor.setHex(J.attenuationColor);if(J.anisotropy!==void 0)this.anisotropy=J.anisotropy;if(J.anisotropyRotation!==void 0)this.anisotropyRotation=J.anisotropyRotation;if(J.fog!==void 0)this.fog=J.fog;if(J.flatShading!==void 0)this.flatShading=J.flatShading;if(J.blending!==void 0)this.blending=J.blending;if(J.combine!==void 0)this.combine=J.combine;if(J.side!==void 0)this.side=J.side;if(J.shadowSide!==void 0)this.shadowSide=J.shadowSide;if(J.opacity!==void 0)this.opacity=J.opacity;if(J.transparent!==void 0)this.transparent=J.transparent;if(J.alphaTest!==void 0)this.alphaTest=J.alphaTest;if(J.alphaHash!==void 0)this.alphaHash=J.alphaHash;if(J.depthFunc!==void 0)this.depthFunc=J.depthFunc;if(J.depthTest!==void 0)this.depthTest=J.depthTest;if(J.depthWrite!==void 0)this.depthWrite=J.depthWrite;if(J.colorWrite!==void 0)this.colorWrite=J.colorWrite;if(J.clippingPlanes!==void 0)this.clippingPlanes=J.clippingPlanes.map(($)=>new Z8().fromJSON($));if(J.clipIntersection!==void 0)this.clipIntersection=J.clipIntersection;if(J.clipShadows!==void 0)this.clipShadows=J.clipShadows;if(J.depthPacking!==void 0)this.depthPacking=J.depthPacking;if(J.blendSrc!==void 0)this.blendSrc=J.blendSrc;if(J.blendDst!==void 0)this.blendDst=J.blendDst;if(J.blendEquation!==void 0)this.blendEquation=J.blendEquation;if(J.blendSrcAlpha!==void 0)this.blendSrcAlpha=J.blendSrcAlpha;if(J.blendDstAlpha!==void 0)this.blendDstAlpha=J.blendDstAlpha;if(J.blendEquationAlpha!==void 0)this.blendEquationAlpha=J.blendEquationAlpha;if(J.blendColor!==void 0&&this.blendColor!==void 0)this.blendColor.setHex(J.blendColor);if(J.blendAlpha!==void 0)this.blendAlpha=J.blendAlpha;if(J.stencilWriteMask!==void 0)this.stencilWriteMask=J.stencilWriteMask;if(J.stencilFunc!==void 0)this.stencilFunc=J.stencilFunc;if(J.stencilRef!==void 0)this.stencilRef=J.stencilRef;if(J.stencilFuncMask!==void 0)this.stencilFuncMask=J.stencilFuncMask;if(J.stencilFail!==void 0)this.stencilFail=J.stencilFail;if(J.stencilZFail!==void 0)this.stencilZFail=J.stencilZFail;if(J.stencilZPass!==void 0)this.stencilZPass=J.stencilZPass;if(J.stencilWrite!==void 0)this.stencilWrite=J.stencilWrite;if(J.wireframe!==void 0)this.wireframe=J.wireframe;if(J.wireframeLinewidth!==void 0)this.wireframeLinewidth=J.wireframeLinewidth;if(J.wireframeLinecap!==void 0)this.wireframeLinecap=J.wireframeLinecap;if(J.wireframeLinejoin!==void 0)this.wireframeLinejoin=J.wireframeLinejoin;if(J.rotation!==void 0)this.rotation=J.rotation;if(J.linewidth!==void 0)this.linewidth=J.linewidth;if(J.linecap!==void 0)this.linecap=J.linecap;if(J.linejoin!==void 0)this.linejoin=J.linejoin;if(J.dashSize!==void 0)this.dashSize=J.dashSize;if(J.gapSize!==void 0)this.gapSize=J.gapSize;if(J.scale!==void 0)this.scale=J.scale;if(J.polygonOffset!==void 0)this.polygonOffset=J.polygonOffset;if(J.polygonOffsetFactor!==void 0)this.polygonOffsetFactor=J.polygonOffsetFactor;if(J.polygonOffsetUnits!==void 0)this.polygonOffsetUnits=J.polygonOffsetUnits;if(J.dithering!==void 0)this.dithering=J.dithering;if(J.alphaToCoverage!==void 0)this.alphaToCoverage=J.alphaToCoverage;if(J.premultipliedAlpha!==void 0)this.premultipliedAlpha=J.premultipliedAlpha;if(J.forceSinglePass!==void 0)this.forceSinglePass=J.forceSinglePass;if(J.allowOverride!==void 0)this.allowOverride=J.allowOverride;if(J.visible!==void 0)this.visible=J.visible;if(J.toneMapped!==void 0)this.toneMapped=J.toneMapped;if(J.userData!==void 0)this.userData=J.userData;if(J.vertexColors!==void 0)if(typeof J.vertexColors==="number")this.vertexColors=J.vertexColors>0;else this.vertexColors=J.vertexColors;if(J.size!==void 0)this.size=J.size;if(J.sizeAttenuation!==void 0)this.sizeAttenuation=J.sizeAttenuation;if(J.map!==void 0)this.map=Q[J.map]||null;if(J.matcap!==void 0)this.matcap=Q[J.matcap]||null;if(J.alphaMap!==void 0)this.alphaMap=Q[J.alphaMap]||null;if(J.bumpMap!==void 0)this.bumpMap=Q[J.bumpMap]||null;if(J.bumpScale!==void 0)this.bumpScale=J.bumpScale;if(J.normalMap!==void 0)this.normalMap=Q[J.normalMap]||null;if(J.normalMapType!==void 0)this.normalMapType=J.normalMapType;if(J.normalScale!==void 0){let $=J.normalScale;if(Array.isArray($)===!1)$=[$,$];this.normalScale=new L0().fromArray($)}if(J.displacementMap!==void 0)this.displacementMap=Q[J.displacementMap]||null;if(J.displacementScale!==void 0)this.displacementScale=J.displacementScale;if(J.displacementBias!==void 0)this.displacementBias=J.displacementBias;if(J.roughnessMap!==void 0)this.roughnessMap=Q[J.roughnessMap]||null;if(J.metalnessMap!==void 0)this.metalnessMap=Q[J.metalnessMap]||null;if(J.emissiveMap!==void 0)this.emissiveMap=Q[J.emissiveMap]||null;if(J.emissiveIntensity!==void 0)this.emissiveIntensity=J.emissiveIntensity;if(J.specularMap!==void 0)this.specularMap=Q[J.specularMap]||null;if(J.specularIntensityMap!==void 0)this.specularIntensityMap=Q[J.specularIntensityMap]||null;if(J.specularColorMap!==void 0)this.specularColorMap=Q[J.specularColorMap]||null;if(J.envMap!==void 0)this.envMap=Q[J.envMap]||null;if(J.envMapRotation!==void 0)this.envMapRotation.fromArray(J.envMapRotation);if(J.envMapIntensity!==void 0)this.envMapIntensity=J.envMapIntensity;if(J.reflectivity!==void 0)this.reflectivity=J.reflectivity;if(J.refractionRatio!==void 0)this.refractionRatio=J.refractionRatio;if(J.lightMap!==void 0)this.lightMap=Q[J.lightMap]||null;if(J.lightMapIntensity!==void 0)this.lightMapIntensity=J.lightMapIntensity;if(J.aoMap!==void 0)this.aoMap=Q[J.aoMap]||null;if(J.aoMapIntensity!==void 0)this.aoMapIntensity=J.aoMapIntensity;if(J.gradientMap!==void 0)this.gradientMap=Q[J.gradientMap]||null;if(J.clearcoatMap!==void 0)this.clearcoatMap=Q[J.clearcoatMap]||null;if(J.clearcoatRoughnessMap!==void 0)this.clearcoatRoughnessMap=Q[J.clearcoatRoughnessMap]||null;if(J.clearcoatNormalMap!==void 0)this.clearcoatNormalMap=Q[J.clearcoatNormalMap]||null;if(J.clearcoatNormalScale!==void 0)this.clearcoatNormalScale=new L0().fromArray(J.clearcoatNormalScale);if(J.diffuseRoughnessMap!==void 0)this.diffuseRoughnessMap=Q[J.diffuseRoughnessMap]||null;if(J.iridescenceMap!==void 0)this.iridescenceMap=Q[J.iridescenceMap]||null;if(J.iridescenceThicknessMap!==void 0)this.iridescenceThicknessMap=Q[J.iridescenceThicknessMap]||null;if(J.transmissionMap!==void 0)this.transmissionMap=Q[J.transmissionMap]||null;if(J.thicknessMap!==void 0)this.thicknessMap=Q[J.thicknessMap]||null;if(J.anisotropyMap!==void 0)this.anisotropyMap=Q[J.anisotropyMap]||null;if(J.sheenColorMap!==void 0)this.sheenColorMap=Q[J.sheenColorMap]||null;if(J.sheenRoughnessMap!==void 0)this.sheenRoughnessMap=Q[J.sheenRoughnessMap]||null;return this}clone(){return new this.constructor().copy(this)}copy(J){this.name=J.name,this.blending=J.blending,this.side=J.side,this.vertexColors=J.vertexColors,this.opacity=J.opacity,this.transparent=J.transparent,this.blendSrc=J.blendSrc,this.blendDst=J.blendDst,this.blendEquation=J.blendEquation,this.blendSrcAlpha=J.blendSrcAlpha,this.blendDstAlpha=J.blendDstAlpha,this.blendEquationAlpha=J.blendEquationAlpha,this.blendColor.copy(J.blendColor),this.blendAlpha=J.blendAlpha,this.depthFunc=J.depthFunc,this.depthTest=J.depthTest,this.depthWrite=J.depthWrite,this.stencilWriteMask=J.stencilWriteMask,this.stencilFunc=J.stencilFunc,this.stencilRef=J.stencilRef,this.stencilFuncMask=J.stencilFuncMask,this.stencilFail=J.stencilFail,this.stencilZFail=J.stencilZFail,this.stencilZPass=J.stencilZPass,this.stencilWrite=J.stencilWrite;let Q=J.clippingPlanes,$=null;if(Q!==null){let Z=Q.length;$=new Array(Z);for(let W=0;W!==Z;++W)$[W]=Q[W].clone()}return this.clippingPlanes=$,this.clipIntersection=J.clipIntersection,this.clipShadows=J.clipShadows,this.shadowSide=J.shadowSide,this.colorWrite=J.colorWrite,this.precision=J.precision,this.polygonOffset=J.polygonOffset,this.polygonOffsetFactor=J.polygonOffsetFactor,this.polygonOffsetUnits=J.polygonOffsetUnits,this.dithering=J.dithering,this.alphaTest=J.alphaTest,this.alphaHash=J.alphaHash,this.alphaToCoverage=J.alphaToCoverage,this.premultipliedAlpha=J.premultipliedAlpha,this.forceSinglePass=J.forceSinglePass,this.allowOverride=J.allowOverride,this.visible=J.visible,this.toneMapped=J.toneMapped,this.userData=JSON.parse(JSON.stringify(J.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(J){if(J===!0)this.version++}}class i7 extends sJ{constructor(J){super();this.isSpriteMaterial=!0,this.type="SpriteMaterial",this.color=new R0(16777215),this.map=null,this.alphaMap=null,this.rotation=0,this.sizeAttenuation=!0,this.transparent=!0,this.fog=!0,this.setValues(J)}copy(J){return super.copy(J),this.color.copy(J.color),this.map=J.map,this.alphaMap=J.alphaMap,this.rotation=J.rotation,this.sizeAttenuation=J.sizeAttenuation,this.fog=J.fog,this}}var d9,_7=new v,u9=new v,c9=new v,n9=new L0,I7=new L0,uK=new v0,z6=new v,C7=new v,_6=new v,DW=new L0,J$=new L0,MW=new L0;class UQ extends KJ{constructor(J=new i7){super();if(this.isSprite=!0,this.type="Sprite",d9===void 0){d9=new EJ;let Q=new Float32Array([-0.5,-0.5,0,0,0,0.5,-0.5,0,1,0,0.5,0.5,0,1,1,-0.5,0.5,0,0,1]),$=new Y7(Q,5);d9.setIndex([0,1,2,0,2,3]),d9.setAttribute("position",new e8($,3,0,!1)),d9.setAttribute("uv",new e8($,2,3,!1))}this.geometry=d9,this.material=J,this.center=new L0(0.5,0.5),this.count=1}intersectsFrustum(J){return J.intersectsSprite(this)}raycast(J,Q){if(J.camera===null)j0('Sprite: "Raycaster.camera" needs to be set in order to raycast against sprites.');if(u9.setFromMatrixScale(this.matrixWorld),uK.copy(J.camera.matrixWorld),this.modelViewMatrix.multiplyMatrices(J.camera.matrixWorldInverse,this.matrixWorld),c9.setFromMatrixPosition(this.modelViewMatrix),J.camera.isPerspectiveCamera&&this.material.sizeAttenuation===!1)u9.multiplyScalar(-c9.z);let $=this.material.rotation,Z,W;if($!==0)W=Math.cos($),Z=Math.sin($);let K=this.center;I6(z6.set(-0.5,-0.5,0),c9,K,u9,Z,W),I6(C7.set(0.5,-0.5,0),c9,K,u9,Z,W),I6(_6.set(0.5,0.5,0),c9,K,u9,Z,W),DW.set(0,0),J$.set(1,0),MW.set(1,1);let X=J.ray.intersectTriangle(z6,C7,_6,!1,_7);if(X===null){if(I6(C7.set(-0.5,0.5,0),c9,K,u9,Z,W),J$.set(0,1),X=J.ray.intersectTriangle(z6,_6,C7,!1,_7),X===null)return}let H=J.ray.origin.distanceTo(_7);if(H<J.near||H>J.far)return;Q.push({distance:H,point:_7.clone(),uv:pJ.getInterpolation(_7,z6,C7,_6,DW,J$,MW,new L0),face:null,object:this})}copy(J,Q){if(super.copy(J,Q),J.center!==void 0)this.center.copy(J.center);return this.material=J.material,this}toJSON(J){let Q=super.toJSON(J);return Q.object.center=this.center.toArray(),Q}}function I6(J,Q,$,Z,W,K){if(n9.subVectors(J,$).addScalar(0.5).multiply(Z),W!==void 0)I7.x=K*n9.x-W*n9.y,I7.y=W*n9.x+K*n9.y;else I7.copy(n9);J.copy(Q),J.x+=I7.x,J.y+=I7.y,J.applyMatrix4(uK)}var v8=new v,Q$=new v,C6=new v,w6=new v;class U7{constructor(J=new v,Q=new v(0,0,-1)){this.origin=J,this.direction=Q}set(J,Q){return this.origin.copy(J),this.direction.copy(Q),this}copy(J){return this.origin.copy(J.origin),this.direction.copy(J.direction),this}at(J,Q){return Q.copy(this.origin).addScaledVector(this.direction,J)}lookAt(J){return this.direction.copy(J).sub(this.origin).normalize(),this}recast(J){return this.origin.copy(this.at(J,v8)),this}closestPointToPoint(J,Q){Q.subVectors(J,this.origin);let $=Q.dot(this.direction);if($<0)return Q.copy(this.origin);return Q.copy(this.origin).addScaledVector(this.direction,$)}distanceToPoint(J){return Math.sqrt(this.distanceSqToPoint(J))}distanceSqToPoint(J){let Q=v8.subVectors(J,this.origin).dot(this.direction);if(Q<0)return this.origin.distanceToSquared(J);return v8.copy(this.origin).addScaledVector(this.direction,Q),v8.distanceToSquared(J)}distanceSqToSegment(J,Q,$,Z){Q$.copy(J).add(Q).multiplyScalar(0.5),C6.copy(Q).sub(J).normalize(),w6.copy(this.origin).sub(Q$);let W=J.distanceTo(Q)*0.5,K=-this.direction.dot(C6),X=w6.dot(this.direction),H=-w6.dot(C6),Y=w6.lengthSq(),U=Math.abs(1-K*K),G,E,N,F;if(U>0)if(G=K*H-X,E=K*X-H,F=W*U,G>=0)if(E>=-F)if(E<=F){let L=1/U;G*=L,E*=L,N=G*(G+K*E+2*X)+E*(K*G+E+2*H)+Y}else E=W,G=Math.max(0,-(K*E+X)),N=-G*G+E*(E+2*H)+Y;else E=-W,G=Math.max(0,-(K*E+X)),N=-G*G+E*(E+2*H)+Y;else if(E<=-F)G=Math.max(0,-(-K*W+X)),E=G>0?-W:Math.min(Math.max(-W,-H),W),N=-G*G+E*(E+2*H)+Y;else if(E<=F)G=0,E=Math.min(Math.max(-W,-H),W),N=E*(E+2*H)+Y;else G=Math.max(0,-(K*W+X)),E=G>0?W:Math.min(Math.max(-W,-H),W),N=-G*G+E*(E+2*H)+Y;else E=K>0?-W:W,G=Math.max(0,-(K*E+X)),N=-G*G+E*(E+2*H)+Y;if($)$.copy(this.origin).addScaledVector(this.direction,G);if(Z)Z.copy(Q$).addScaledVector(C6,E);return N}intersectSphere(J,Q){if(J.radius<0)return null;v8.subVectors(J.center,this.origin);let $=v8.dot(this.direction),Z=v8.dot(v8)-$*$,W=J.radius*J.radius;if(Z>W)return null;let K=Math.sqrt(W-Z),X=$-K,H=$+K;if(H<0)return null;if(X<0)return this.at(H,Q);return this.at(X,Q)}intersectsSphere(J){if(J.radius<0)return!1;return this.distanceSqToPoint(J.center)<=J.radius*J.radius}distanceToPlane(J){let Q=J.normal.dot(this.direction);if(Q===0){if(J.distanceToPoint(this.origin)===0)return 0;return null}let $=-(this.origin.dot(J.normal)+J.constant)/Q;return $>=0?$:null}intersectPlane(J,Q){let $=this.distanceToPlane(J);if($===null)return null;return this.at($,Q)}intersectsPlane(J){let Q=J.distanceToPoint(this.origin);if(Q===0)return!0;if(J.normal.dot(this.direction)*Q<0)return!0;return!1}intersectBox(J,Q){let $,Z,W,K,X,H,Y=1/this.direction.x,U=1/this.direction.y,G=1/this.direction.z,E=this.origin;if(Y>=0)$=(J.min.x-E.x)*Y,Z=(J.max.x-E.x)*Y;else $=(J.max.x-E.x)*Y,Z=(J.min.x-E.x)*Y;if(U>=0)W=(J.min.y-E.y)*U,K=(J.max.y-E.y)*U;else W=(J.max.y-E.y)*U,K=(J.min.y-E.y)*U;if($>K||W>Z)return null;if(W>$||isNaN($))$=W;if(K<Z||isNaN(Z))Z=K;if(G>=0)X=(J.min.z-E.z)*G,H=(J.max.z-E.z)*G;else X=(J.max.z-E.z)*G,H=(J.min.z-E.z)*G;if($>H||X>Z)return null;if(X>$||$!==$)$=X;if(H<Z||Z!==Z)Z=H;if(Z<0)return null;return this.at($>=0?$:Z,Q)}intersectsBox(J){return this.intersectBox(J,v8)!==null}intersectTriangle(J,Q,$,Z,W){let K=this.origin,X=this.direction,H=X.x,Y=X.y,U=X.z,G=J.x-K.x,E=J.y-K.y,N=J.z-K.z,F=Q.x-K.x,L=Q.y-K.y,V=Q.z-K.z,q=$.x-K.x,O=$.y-K.y,z=$.z-K.z,_=Math.abs(H),k=Math.abs(Y),C=Math.abs(U),w,R,B,T,p,A,g,i,P,c,a,x;if(_>=k&&_>=C)if(B=H,A=G,P=F,x=q,H>=0)w=Y,R=U,T=E,p=N,g=L,i=V,c=O,a=z;else w=U,R=Y,T=N,p=E,g=V,i=L,c=z,a=O;else if(k>=C)if(B=Y,A=E,P=L,x=O,Y>=0)w=U,R=H,T=N,p=G,g=V,i=F,c=z,a=q;else w=H,R=U,T=G,p=N,g=F,i=V,c=q,a=z;else if(B=U,A=N,P=V,x=z,U>=0)w=H,R=Y,T=G,p=E,g=F,i=L,c=q,a=O;else w=Y,R=H,T=E,p=G,g=L,i=F,c=O,a=q;if(B===0)return null;let K0=w/B,u=R/B,t=1/B,$0=T-K0*A,z0=p-u*A,o=g-K0*P,Q0=i-u*P,k0=c-K0*x,A0=a-u*x,T0=k0*Q0-A0*o,B0=$0*A0-z0*k0,t0=o*z0-Q0*$0;if(Z){if(T0<0||B0<0||t0<0)return null}else if((T0<0||B0<0||t0<0)&&(T0>0||B0>0||t0>0))return null;let l0=T0+B0+t0;if(l0===0)return null;let b0=t*(T0*A+B0*P+t0*x);if(l0>0?b0<0:b0>0)return null;return this.at(b0/l0,W)}applyMatrix4(J){return this.origin.applyMatrix4(J),this.direction.transformDirection(J),this}equals(J){return J.origin.equals(this.origin)&&J.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}}class J8 extends sJ{constructor(J){super();this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new R0(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new f8,this.combine=0,this.reflectivity=1,this.refractionRatio=0.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(J)}copy(J){return super.copy(J),this.color.copy(J.color),this.map=J.map,this.lightMap=J.lightMap,this.lightMapIntensity=J.lightMapIntensity,this.aoMap=J.aoMap,this.aoMapIntensity=J.aoMapIntensity,this.specularMap=J.specularMap,this.alphaMap=J.alphaMap,this.envMap=J.envMap,this.envMapRotation.copy(J.envMapRotation),this.combine=J.combine,this.reflectivity=J.reflectivity,this.refractionRatio=J.refractionRatio,this.wireframe=J.wireframe,this.wireframeLinewidth=J.wireframeLinewidth,this.wireframeLinecap=J.wireframeLinecap,this.wireframeLinejoin=J.wireframeLinejoin,this.fog=J.fog,this}}var VW=new v0,L9=new U7,P6=new eJ,kW=new v,A6=new v,T6=new v,S6=new v,$$=new v,j6=new v,BW=new v,v6=new v;class r0 extends KJ{constructor(J=new EJ,Q=new J8){super();this.isMesh=!0,this.type="Mesh",this.geometry=J,this.material=Q,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(J,Q){if(super.copy(J,Q),J.morphTargetInfluences!==void 0)this.morphTargetInfluences=J.morphTargetInfluences.slice();else this.morphTargetInfluences=void 0;if(J.morphTargetDictionary!==void 0)this.morphTargetDictionary=Object.assign({},J.morphTargetDictionary);else this.morphTargetDictionary=void 0;return this.material=Array.isArray(J.material)?J.material.slice():J.material,this.geometry=J.geometry,this}updateMorphTargets(){let Q=this.geometry.morphAttributes,$=Object.keys(Q);if($.length>0){let Z=Q[$[0]];if(Z!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let W=0,K=Z.length;W<K;W++){let X=Z[W].name||String(W);this.morphTargetInfluences.push(0),this.morphTargetDictionary[X]=W}}}}getVertexPosition(J,Q){let $=this.geometry,Z=$.attributes.position,W=$.morphAttributes.position,K=$.morphTargetsRelative;Q.fromBufferAttribute(Z,J);let X=this.morphTargetInfluences;if(W&&X){j6.set(0,0,0);for(let H=0,Y=W.length;H<Y;H++){let U=X[H],G=W[H];if(U===0)continue;if($$.fromBufferAttribute(G,J),K)j6.addScaledVector($$,U);else j6.addScaledVector($$.sub(Q),U)}Q.add(j6)}return Q}intersectsFrustum(J){return J.intersectsObject(this)}raycast(J,Q){let $=this.geometry,Z=this.material,W=this.matrixWorld;if(Z===void 0)return;if($.boundingSphere===null)$.computeBoundingSphere();if(P6.copy($.boundingSphere),P6.applyMatrix4(W),L9.copy(J.ray).recast(J.near),P6.containsPoint(L9.origin)===!1){if(L9.intersectSphere(P6,kW)===null)return;if(L9.origin.distanceToSquared(kW)>(J.far-J.near)**2)return}if(VW.copy(W).invert(),L9.copy(J.ray).applyMatrix4(VW),$.boundingBox!==null){if(L9.intersectsBox($.boundingBox)===!1)return}this._computeIntersections(J,Q,L9)}_computeIntersections(J,Q,$){let Z,W=this.geometry,K=this.material,X=W.index,H=W.attributes.position,Y=W.attributes.uv,U=W.attributes.uv1,G=W.attributes.normal,E=W.groups,N=W.drawRange;if(X!==null)if(Array.isArray(K))for(let F=0,L=E.length;F<L;F++){let V=E[F],q=K[V.materialIndex],O=Math.max(V.start,N.start),z=Math.min(X.count,Math.min(V.start+V.count,N.start+N.count));for(let _=O,k=z;_<k;_+=3){let C=X.getX(_),w=X.getX(_+1),R=X.getX(_+2);if(Z=y6(this,q,J,$,Y,U,G,C,w,R),Z)Z.faceIndex=Math.floor(_/3),Z.face.materialIndex=V.materialIndex,Q.push(Z)}}else{let F=Math.max(0,N.start),L=Math.min(X.count,N.start+N.count);for(let V=F,q=L;V<q;V+=3){let O=X.getX(V),z=X.getX(V+1),_=X.getX(V+2);if(Z=y6(this,K,J,$,Y,U,G,O,z,_),Z)Z.faceIndex=Math.floor(V/3),Q.push(Z)}}else if(H!==void 0)if(Array.isArray(K))for(let F=0,L=E.length;F<L;F++){let V=E[F],q=K[V.materialIndex],O=Math.max(V.start,N.start),z=Math.min(H.count,Math.min(V.start+V.count,N.start+N.count));for(let _=O,k=z;_<k;_+=3){let C=_,w=_+1,R=_+2;if(Z=y6(this,q,J,$,Y,U,G,C,w,R),Z)Z.faceIndex=Math.floor(_/3),Z.face.materialIndex=V.materialIndex,Q.push(Z)}}else{let F=Math.max(0,N.start),L=Math.min(H.count,N.start+N.count);for(let V=F,q=L;V<q;V+=3){let O=V,z=V+1,_=V+2;if(Z=y6(this,K,J,$,Y,U,G,O,z,_),Z)Z.faceIndex=Math.floor(V/3),Q.push(Z)}}}}function IY(J,Q,$,Z,W,K,X,H){let Y;if(Q.side===1)Y=Z.intersectTriangle(X,K,W,!0,H);else Y=Z.intersectTriangle(W,K,X,Q.side===0,H);if(Y===null)return null;v6.copy(H),v6.applyMatrix4(J.matrixWorld);let U=$.ray.origin.distanceTo(v6);if(U<$.near||U>$.far)return null;return{distance:U,point:v6.clone(),object:J}}function y6(J,Q,$,Z,W,K,X,H,Y,U){J.getVertexPosition(H,A6),J.getVertexPosition(Y,T6),J.getVertexPosition(U,S6);let G=IY(J,Q,$,Z,A6,T6,S6,BW);if(G){let E=new v;if(pJ.getBarycoord(BW,A6,T6,S6,E),W)G.uv=pJ.getInterpolatedAttribute(W,H,Y,U,E,new L0);if(K)G.uv1=pJ.getInterpolatedAttribute(K,H,Y,U,E,new L0);if(X){if(G.normal=pJ.getInterpolatedAttribute(X,H,Y,U,E,new v),G.normal.dot(Z.direction)>0)G.normal.multiplyScalar(-1)}let N={a:H,b:Y,c:U,normal:new v,materialIndex:0};pJ.getNormal(A6,T6,S6,N.normal),G.face=N,G.barycoord=E}return G}var w7=new a0,zW=new a0,_W=new a0,CY=new a0,IW=new v0,h6=new v,Z$=new eJ,CW=new v0,W$=new U7;class GQ extends r0{constructor(J,Q){super(J,Q);this.isSkinnedMesh=!0,this.type="SkinnedMesh",this.bindMode="attached",this.bindMatrix=new v0,this.bindMatrixInverse=new v0,this.boundingBox=null,this.boundingSphere=null}computeBoundingBox(){let J=this.geometry;if(this.boundingBox===null)this.boundingBox=new X8;this.boundingBox.makeEmpty();let Q=J.getAttribute("position");for(let $=0;$<Q.count;$++)this.getVertexPosition($,h6),this.boundingBox.expandByPoint(h6)}computeBoundingSphere(){let J=this.geometry;if(this.boundingSphere===null)this.boundingSphere=new eJ;this.boundingSphere.makeEmpty();let Q=J.getAttribute("position");for(let $=0;$<Q.count;$++)this.getVertexPosition($,h6),this.boundingSphere.expandByPoint(h6)}copy(J,Q){return super.copy(J,Q),this.bindMode=J.bindMode,this.bindMatrix.copy(J.bindMatrix),this.bindMatrixInverse.copy(J.bindMatrixInverse),this.skeleton=J.skeleton,this.boundingBox=J.boundingBox!==null?J.boundingBox.clone():null,this.boundingSphere=J.boundingSphere!==null?J.boundingSphere.clone():null,this}raycast(J,Q){let $=this.material,Z=this.matrixWorld;if($===void 0)return;if(this.boundingSphere===null)this.computeBoundingSphere();if(Z$.copy(this.boundingSphere),Z$.applyMatrix4(Z),J.ray.intersectsSphere(Z$)===!1)return;if(CW.copy(Z).invert(),W$.copy(J.ray).applyMatrix4(CW),this.boundingBox!==null){if(W$.intersectsBox(this.boundingBox)===!1)return}this._computeIntersections(J,Q,W$)}getVertexPosition(J,Q){return super.getVertexPosition(J,Q),this.applyBoneTransform(J,Q),Q}bind(J,Q){if(this.skeleton=J,Q===void 0)this.updateMatrixWorld(!0),this.skeleton.calculateInverses(),Q=this.matrixWorld;this.bindMatrix.copy(Q),this.bindMatrixInverse.copy(Q).invert()}pose(){this.skeleton.pose()}normalizeSkinWeights(){let J=new a0,Q=this.geometry.attributes.skinWeight;for(let $=0,Z=Q.count;$<Z;$++){J.fromBufferAttribute(Q,$);let W=1/J.manhattanLength();if(W!==1/0)J.multiplyScalar(W);else J.set(1,0,0,0);Q.setXYZW($,J.x,J.y,J.z,J.w)}}updateMatrixWorld(J){if(super.updateMatrixWorld(J),this.bindMode==="attached")this.bindMatrixInverse.copy(this.matrixWorld).invert();else if(this.bindMode==="detached")this.bindMatrixInverse.copy(this.bindMatrix).invert();else C0("SkinnedMesh: Unrecognized bindMode: "+this.bindMode)}applyBoneTransform(J,Q){let $=this.skeleton,Z=this.geometry;if(zW.fromBufferAttribute(Z.attributes.skinIndex,J),_W.fromBufferAttribute(Z.attributes.skinWeight,J),Q.isVector4)w7.copy(Q),Q.set(0,0,0,0);else w7.set(Q.x,Q.y,Q.z,1),Q.set(0,0,0);w7.applyMatrix4(this.bindMatrix);for(let W=0;W<4;W++){let K=_W.getComponent(W);if(K!==0){let X=zW.getComponent(W);IW.multiplyMatrices($.bones[X].matrixWorld,$.boneInverses[X]),Q.addScaledVector(CY.copy(w7).applyMatrix4(IW),K)}}if(Q.isVector4)Q.w=w7.w;return Q.applyMatrix4(this.bindMatrixInverse)}}class o7 extends KJ{constructor(){super();this.isBone=!0,this.type="Bone"}}class a7 extends FJ{constructor(J=null,Q=1,$=1,Z,W,K,X,H,Y=1003,U=1003,G,E){super(null,K,X,H,Y,U,Z,W,G,E);this.isDataTexture=!0,this.image={data:J,width:Q,height:$},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}}var wW=new v0,wY=new v0;class r7{constructor(J=[],Q=[]){this.uuid=z8(),this.bones=J.slice(0),this.boneInverses=Q,this.boneMatrices=null,this.previousBoneMatrices=null,this.boneTexture=null,this.previousBoneTexture=null,this.init()}init(){let J=this.bones,Q=this.boneInverses;if(this.boneMatrices=new Float32Array(J.length*16),Q.length===0)this.calculateInverses();else if(J.length!==Q.length){C0("Skeleton: Number of inverse bone matrices does not match amount of bones."),this.boneInverses=[];for(let $=0,Z=this.bones.length;$<Z;$++)this.boneInverses.push(new v0)}}calculateInverses(){this.boneInverses.length=0;for(let J=0,Q=this.bones.length;J<Q;J++){let $=new v0;if(this.bones[J])$.copy(this.bones[J].matrixWorld).invert();this.boneInverses.push($)}}pose(){for(let J=0,Q=this.bones.length;J<Q;J++){let $=this.bones[J];if($)$.matrixWorld.copy(this.boneInverses[J]).invert()}for(let J=0,Q=this.bones.length;J<Q;J++){let $=this.bones[J];if($){if($.parent&&$.parent.isBone)$.matrix.copy($.parent.matrixWorld).invert(),$.matrix.multiply($.matrixWorld);else $.matrix.copy($.matrixWorld);$.matrix.decompose($.position,$.quaternion,$.scale)}}}update(){let J=this.bones,Q=this.boneInverses,$=this.boneMatrices,Z=this.boneTexture;for(let W=0,K=J.length;W<K;W++){let X=J[W]?J[W].matrixWorld:wY;wW.multiplyMatrices(X,Q[W]),wW.toArray($,W*16)}if(Z!==null)Z.needsUpdate=!0}clone(){return new r7(this.bones,this.boneInverses)}computeBoneTexture(){let J=Math.sqrt(this.bones.length*4);J=Math.ceil(J/4)*4,J=Math.max(J,4);let Q=new Float32Array(J*J*4);Q.set(this.boneMatrices);let $=new a7(Q,J,J,1023,1015);return $.needsUpdate=!0,this.boneMatrices=Q,this.boneTexture=$,this}getBoneByName(J){for(let Q=0,$=this.bones.length;Q<$;Q++){let Z=this.bones[Q];if(Z.name===J)return Z}return}dispose(){if(this.boneTexture!==null)this.boneTexture.dispose(),this.boneTexture=null;if(this.previousBoneTexture!==null)this.previousBoneTexture.dispose(),this.previousBoneTexture=null}fromJSON(J,Q){this.uuid=J.uuid;for(let $=0,Z=J.bones.length;$<Z;$++){let W=J.bones[$],K=Q[W];if(K===void 0)C0("Skeleton: No bone found with UUID:",W),K=new o7;this.bones.push(K),this.boneInverses.push(new v0().fromArray(J.boneInverses[$]))}return this.init(),this}toJSON(){let J={metadata:{version:4.7,type:"Skeleton",generator:"Skeleton.toJSON"},bones:[],boneInverses:[]};J.uuid=this.uuid;let Q=this.bones,$=this.boneInverses;for(let Z=0,W=Q.length;Z<W;Z++){let K=Q[Z];J.bones.push(K.uuid);let X=$[Z];J.boneInverses.push(X.toArray())}return J}}class J9 extends OJ{constructor(J,Q,$,Z=1){super(J,Q,$);this.isInstancedBufferAttribute=!0,this.meshPerAttribute=Z}copy(J){return super.copy(J),this.meshPerAttribute=J.meshPerAttribute,this}toJSON(){let J=super.toJSON();return J.meshPerAttribute=this.meshPerAttribute,J.isInstancedBufferAttribute=!0,J}}var s9=new v0,PW=new v0,f6=[],AW=new X8,PY=new v0,P7=new r0,A7=new eJ;class EQ extends r0{constructor(J,Q,$){super(J,Q);this.isInstancedMesh=!0,this.instanceMatrix=new J9(new Float32Array($*16),16),this.instanceColor=null,this.morphTexture=null,this.count=$,this.boundingBox=null,this.boundingSphere=null;for(let Z=0;Z<$;Z++)this.setMatrixAt(Z,PY)}computeBoundingBox(){let J=this.geometry,Q=this.count;if(this.boundingBox===null)this.boundingBox=new X8;if(J.boundingBox===null)J.computeBoundingBox();this.boundingBox.makeEmpty();for(let $=0;$<Q;$++)this.getMatrixAt($,s9),AW.copy(J.boundingBox).applyMatrix4(s9),this.boundingBox.union(AW)}computeBoundingSphere(){let J=this.geometry,Q=this.count;if(this.boundingSphere===null)this.boundingSphere=new eJ;if(J.boundingSphere===null)J.computeBoundingSphere();this.boundingSphere.makeEmpty();for(let $=0;$<Q;$++)this.getMatrixAt($,s9),A7.copy(J.boundingSphere).applyMatrix4(s9),this.boundingSphere.union(A7)}copy(J,Q){return super.copy(J,Q),this.instanceMatrix.copy(J.instanceMatrix),this.morphTexture=J.morphTexture!==null?J.morphTexture.clone():null,this.instanceColor=J.instanceColor!==null?J.instanceColor.clone():null,this.count=J.count,this.boundingBox=J.boundingBox!==null?J.boundingBox.clone():null,this.boundingSphere=J.boundingSphere!==null?J.boundingSphere.clone():null,this}getColorAt(J,Q){if(this.instanceColor===null)return Q.setRGB(1,1,1);else return Q.fromArray(this.instanceColor.array,J*3)}getMatrixAt(J,Q){return Q.fromArray(this.instanceMatrix.array,J*16)}getMorphAt(J,Q){let $=Q.morphTargetInfluences,Z=this.morphTexture.source.data.data,W=$.length+1,K=J*W+1;for(let X=0;X<$.length;X++)$[X]=Z[K+X]}raycast(J,Q){let $=this.matrixWorld,Z=this.count;if(P7.geometry=this.geometry,P7.material=this.material,P7.material===void 0)return;if(this.boundingSphere===null)this.computeBoundingSphere();if(A7.copy(this.boundingSphere),A7.applyMatrix4($),J.ray.intersectsSphere(A7)===!1)return;for(let W=0;W<Z;W++){this.getMatrixAt(W,s9),PW.multiplyMatrices($,s9),P7.matrixWorld=PW,P7.raycast(J,f6);for(let K=0,X=f6.length;K<X;K++){let H=f6[K];H.instanceId=W,H.object=this,Q.push(H)}f6.length=0}}setColorAt(J,Q){if(this.instanceColor===null)this.instanceColor=new J9(new Float32Array(this.instanceMatrix.count*3).fill(1),3);return Q.toArray(this.instanceColor.array,J*3),this}setMatrixAt(J,Q){return Q.toArray(this.instanceMatrix.array,J*16),this}setMorphAt(J,Q){let $=Q.morphTargetInfluences,Z=$.length+1;if(this.morphTexture===null)this.morphTexture=new a7(new Float32Array(Z*this.count),Z,this.count,1028,1015);let W=this.morphTexture.source.data.data,K=0;for(let Y=0;Y<$.length;Y++)K+=$[Y];let X=this.geometry.morphTargetsRelative?1:1-K,H=Z*J;return W[H]=X,W.set($,H+1),this}updateMorphTargets(){}dispose(){if(super.dispose(),this.instanceMatrix.dispose(),this.instanceColor!==null)this.instanceColor.dispose();if(this.morphTexture!==null)this.morphTexture.dispose(),this.morphTexture=null}}var D9=new eJ,AY=new L0(0.5,0.5),b6=new v;class k9{constructor(J=new Z8,Q=new Z8,$=new Z8,Z=new Z8,W=new Z8,K=new Z8){this.planes=[J,Q,$,Z,W,K]}set(J,Q,$,Z,W,K){let X=this.planes;return X[0].copy(J),X[1].copy(Q),X[2].copy($),X[3].copy(Z),X[4].copy(W),X[5].copy(K),this}copy(J){let Q=this.planes;for(let $=0;$<6;$++)Q[$].copy(J.planes[$]);return this}setFromProjectionMatrix(J,Q=2000,$=!1){let Z=this.planes,W=J.elements,K=W[0],X=W[1],H=W[2],Y=W[3],U=W[4],G=W[5],E=W[6],N=W[7],F=W[8],L=W[9],V=W[10],q=W[11],O=W[12],z=W[13],_=W[14],k=W[15];if(Z[0].setComponents(Y-K,N-U,q-F,k-O).normalize(),Z[1].setComponents(Y+K,N+U,q+F,k+O).normalize(),Z[2].setComponents(Y+X,N+G,q+L,k+z).normalize(),Z[3].setComponents(Y-X,N-G,q-L,k-z).normalize(),$)Z[4].setComponents(H,E,V,_).normalize(),Z[5].setComponents(Y-H,N-E,q-V,k-_).normalize();else if(Z[4].setComponents(Y-H,N-E,q-V,k-_).normalize(),Q===2000)Z[5].setComponents(Y+H,N+E,q+V,k+_).normalize();else if(Q===2001)Z[5].setComponents(H,E,V,_).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+Q);return this}intersectsObject(J){if(J.boundingSphere!==void 0){if(J.boundingSphere===null)J.computeBoundingSphere();D9.copy(J.boundingSphere).applyMatrix4(J.matrixWorld)}else{let Q=J.geometry;if(Q.boundingSphere===null)Q.computeBoundingSphere();D9.copy(Q.boundingSphere).applyMatrix4(J.matrixWorld)}return this.intersectsSphere(D9)}intersectsSprite(J){D9.center.set(0,0,0);let Q=AY.distanceTo(J.center);return D9.radius=0.7071067811865476+Q,D9.applyMatrix4(J.matrixWorld),this.intersectsSphere(D9)}intersectsSphere(J){let Q=this.planes,$=J.center,Z=-J.radius;for(let W=0;W<6;W++)if(Q[W].distanceToPoint($)<Z)return!1;return!0}intersectsBox(J){let Q=this.planes;for(let $=0;$<6;$++){let Z=Q[$];if(b6.x=Z.normal.x>0?J.max.x:J.min.x,b6.y=Z.normal.y>0?J.max.y:J.min.y,b6.z=Z.normal.z>0?J.max.z:J.min.z,Z.distanceToPoint(b6)<0)return!1}return!0}containsPoint(J){let Q=this.planes;for(let $=0;$<6;$++)if(Q[$].distanceToPoint(J)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}}var TW=new v0;class NQ{constructor(){this.coordinateSystem=2000,this._frustums=[],this._count=0}setFromArrayCamera(J){let Q=J.cameras,$=this._frustums;for(let Z=0;Z<Q.length;Z++){let W=Q[Z];if(TW.multiplyMatrices(W.projectionMatrix,W.matrixWorldInverse),$[Z]===void 0)$[Z]=new k9;$[Z].setFromProjectionMatrix(TW,W.coordinateSystem,W.reversedDepth)}return this._count=Q.length,this}getFrustum(J){return this._frustums[J]}intersectsObject(J){let Q=this._frustums;for(let $=0;$<this._count;$++)if(Q[$].intersectsObject(J))return!0;return!1}intersectsSprite(J){let Q=this._frustums;for(let $=0;$<this._count;$++)if(Q[$].intersectsSprite(J))return!0;return!1}intersectsSphere(J){let Q=this._frustums;for(let $=0;$<this._count;$++)if(Q[$].intersectsSphere(J))return!0;return!1}intersectsBox(J){let Q=this._frustums;for(let $=0;$<this._count;$++)if(Q[$].intersectsBox(J))return!0;return!1}containsPoint(J){let Q=this._frustums;for(let $=0;$<this._count;$++)if(Q[$].containsPoint(J))return!0;return!1}copy(J){this.coordinateSystem=J.coordinateSystem;let Q=this._frustums,$=J._frustums;for(let Z=0;Z<J._count;Z++){if(Q[Z]===void 0)Q[Z]=new k9;Q[Z].copy($[Z])}return this._count=J._count,this}clone(){return new NQ().copy(this)}}class t7 extends sJ{constructor(J){super();this.isLineBasicMaterial=!0,this.type="LineBasicMaterial",this.color=new R0(16777215),this.map=null,this.linewidth=1,this.linecap="round",this.linejoin="round",this.fog=!0,this.setValues(J)}copy(J){return super.copy(J),this.color.copy(J.color),this.map=J.map,this.linewidth=J.linewidth,this.linecap=J.linecap,this.linejoin=J.linejoin,this.fog=J.fog,this}}var u6=new v,c6=new v,SW=new v0,T7=new U7,x6=new eJ,K$=new v,jW=new v;class G7 extends KJ{constructor(J=new EJ,Q=new t7){super();this.isLine=!0,this.type="Line",this.geometry=J,this.material=Q,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(J,Q){if(super.copy(J,Q),J.morphTargetInfluences!==void 0)this.morphTargetInfluences=J.morphTargetInfluences.slice();else this.morphTargetInfluences=void 0;if(J.morphTargetDictionary!==void 0)this.morphTargetDictionary=Object.assign({},J.morphTargetDictionary);else this.morphTargetDictionary=void 0;return this.material=Array.isArray(J.material)?J.material.slice():J.material,this.geometry=J.geometry,this}computeLineDistances(){let J=this.geometry;if(J.index===null){let Q=J.attributes.position,$=[0];for(let Z=1,W=Q.count;Z<W;Z++)u6.fromBufferAttribute(Q,Z-1),c6.fromBufferAttribute(Q,Z),$[Z]=$[Z-1],$[Z]+=u6.distanceTo(c6);J.setAttribute("lineDistance",new YJ($,1))}else C0("Line.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}intersectsFrustum(J){return J.intersectsObject(this)}raycast(J,Q){let $=this.geometry,Z=this.matrixWorld,W=J.params.Line.threshold,K=$.drawRange;if($.boundingSphere===null)$.computeBoundingSphere();if(x6.copy($.boundingSphere),x6.applyMatrix4(Z),x6.radius+=W,J.ray.intersectsSphere(x6)===!1)return;SW.copy(Z).invert(),T7.copy(J.ray).applyMatrix4(SW);let X=W/((this.scale.x+this.scale.y+this.scale.z)/3),H=X*X,Y=this.isLineSegments?2:1,U=$.index,E=$.attributes.position;if(U!==null){let N=Math.max(0,K.start),F=Math.min(U.count,K.start+K.count);for(let L=N,V=F-1;L<V;L+=Y){let q=U.getX(L),O=U.getX(L+1),z=g6(this,J,T7,H,q,O,L);if(z)Q.push(z)}if(this.isLineLoop){let L=U.getX(F-1),V=U.getX(N),q=g6(this,J,T7,H,L,V,F-1);if(q)Q.push(q)}}else{let N=Math.max(0,K.start),F=Math.min(E.count,K.start+K.count);for(let L=N,V=F-1;L<V;L+=Y){let q=g6(this,J,T7,H,L,L+1,L);if(q)Q.push(q)}if(this.isLineLoop){let L=g6(this,J,T7,H,F-1,N,F-1);if(L)Q.push(L)}}}updateMorphTargets(){let Q=this.geometry.morphAttributes,$=Object.keys(Q);if($.length>0){let Z=Q[$[0]];if(Z!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let W=0,K=Z.length;W<K;W++){let X=Z[W].name||String(W);this.morphTargetInfluences.push(0),this.morphTargetDictionary[X]=W}}}}}function g6(J,Q,$,Z,W,K,X){let H=J.geometry.attributes.position;if(u6.fromBufferAttribute(H,W),c6.fromBufferAttribute(H,K),$.distanceSqToSegment(u6,c6,K$,jW)>Z)return;K$.applyMatrix4(J.matrixWorld);let U=Q.ray.origin.distanceTo(K$);if(U<Q.near||U>Q.far)return;return{distance:U,point:jW.clone().applyMatrix4(J.matrixWorld),index:X,face:null,faceIndex:null,barycoord:null,object:J}}var vW=new v,yW=new v;class qQ extends G7{constructor(J,Q){super(J,Q);this.isLineSegments=!0,this.type="LineSegments"}computeLineDistances(){let J=this.geometry;if(J.index===null){let Q=J.attributes.position,$=[];for(let Z=0,W=Q.count;Z<W;Z+=2)vW.fromBufferAttribute(Q,Z),yW.fromBufferAttribute(Q,Z+1),$[Z]=Z===0?0:$[Z-1],$[Z+1]=$[Z]+vW.distanceTo(yW);J.setAttribute("lineDistance",new YJ($,1))}else C0("LineSegments.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}}class FQ extends G7{constructor(J,Q){super(J,Q);this.isLineLoop=!0,this.type="LineLoop"}}class e7 extends sJ{constructor(J){super();this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new R0(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(J)}copy(J){return super.copy(J),this.color.copy(J.color),this.map=J.map,this.alphaMap=J.alphaMap,this.size=J.size,this.sizeAttenuation=J.sizeAttenuation,this.fog=J.fog,this}}var hW=new v0,Y$=new U7,p6=new eJ,m6=new v;class w9 extends KJ{constructor(J=new EJ,Q=new e7){super();this.isPoints=!0,this.type="Points",this.geometry=J,this.material=Q,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(J,Q){if(super.copy(J,Q),J.morphTargetInfluences!==void 0)this.morphTargetInfluences=J.morphTargetInfluences.slice();else this.morphTargetInfluences=void 0;if(J.morphTargetDictionary!==void 0)this.morphTargetDictionary=Object.assign({},J.morphTargetDictionary);else this.morphTargetDictionary=void 0;return this.material=Array.isArray(J.material)?J.material.slice():J.material,this.geometry=J.geometry,this}intersectsFrustum(J){return J.intersectsObject(this)}raycast(J,Q){let $=this.geometry,Z=this.matrixWorld,W=J.params.Points.threshold,K=$.drawRange;if($.boundingSphere===null)$.computeBoundingSphere();if(p6.copy($.boundingSphere),p6.applyMatrix4(Z),p6.radius+=W,J.ray.intersectsSphere(p6)===!1)return;hW.copy(Z).invert(),Y$.copy(J.ray).applyMatrix4(hW);let X=W/((this.scale.x+this.scale.y+this.scale.z)/3),H=X*X,Y=$.index,G=$.attributes.position;if(Y!==null){let E=Math.max(0,K.start),N=Math.min(Y.count,K.start+K.count);for(let F=E,L=N;F<L;F++){let V=Y.getX(F);m6.fromBufferAttribute(G,V),fW(m6,V,H,Z,J,Q,this)}}else{let E=Math.max(0,K.start),N=Math.min(G.count,K.start+K.count);for(let F=E,L=N;F<L;F++)m6.fromBufferAttribute(G,F),fW(m6,F,H,Z,J,Q,this)}}updateMorphTargets(){let Q=this.geometry.morphAttributes,$=Object.keys(Q);if($.length>0){let Z=Q[$[0]];if(Z!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let W=0,K=Z.length;W<K;W++){let X=Z[W].name||String(W);this.morphTargetInfluences.push(0),this.morphTargetDictionary[X]=W}}}}}function fW(J,Q,$,Z,W,K,X){let H=Y$.distanceSqToPoint(J);if(H<$){let Y=new v;Y$.closestPointToPoint(J,Y),Y.applyMatrix4(Z);let U=W.ray.origin.distanceTo(Y);if(U<W.near||U>W.far)return;K.push({distance:U,distanceToRay:Math.sqrt(H),point:Y,index:Q,face:null,faceIndex:null,barycoord:null,object:X})}}class OQ extends FJ{constructor(J=[],Q=301,$,Z,W,K,X,H,Y,U){super(J,Q,$,Z,W,K,X,H,Y,U);this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(J){this.image=J}}class RQ extends FJ{constructor(J,Q,$,Z,W,K,X,H,Y){super(J,Q,$,Z,W,K,X,H,Y);this.isCanvasTexture=!0,this.needsUpdate=!0}}class W9 extends FJ{constructor(J,Q,$=1014,Z,W,K,X=1003,H=1003,Y,U=1026,G=1){if(U!==1026&&U!==1027)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let E={width:J,height:Q,depth:G};super(E,Z,W,K,X,H,U,$,Y);this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(J){return super.copy(J),this.source=new n7(Object.assign({},J.image)),this.compareFunction=J.compareFunction,this}toJSON(J){let Q=super.toJSON(J);return Q.compareFunction=this.compareFunction,Q}}class LQ extends W9{constructor(J,Q=1014,$=301,Z,W,K=1003,X=1003,H,Y=1026){let U={width:J,height:J,depth:1},G=[U,U,U,U,U,U];super(J,J,Q,$,Z,W,K,X,H,Y);this.image=G,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(J){this.image=J}}class DQ extends FJ{constructor(J=null){super();this.sourceTexture=J,this.isExternalTexture=!0}copy(J){return super.copy(J),this.sourceTexture=J.sourceTexture,this}}class E7 extends EJ{constructor(J=1,Q=1,$=1,Z=1,W=1,K=1){super();this.type="BoxGeometry",this.parameters={width:J,height:Q,depth:$,widthSegments:Z,heightSegments:W,depthSegments:K};let X=this;Z=Math.floor(Z),W=Math.floor(W),K=Math.floor(K);let H=[],Y=[],U=[],G=[],E=0,N=0;F("z","y","x",-1,-1,$,Q,J,K,W,0),F("z","y","x",1,-1,$,Q,-J,K,W,1),F("x","z","y",1,1,J,$,Q,Z,K,2),F("x","z","y",1,-1,J,$,-Q,Z,K,3),F("x","y","z",1,-1,J,Q,$,Z,W,4),F("x","y","z",-1,-1,J,Q,-$,Z,W,5),this.setIndex(H),this.setAttribute("position",new YJ(Y,3)),this.setAttribute("normal",new YJ(U,3)),this.setAttribute("uv",new YJ(G,2));function F(L,V,q,O,z,_,k,C,w,R,B){let T=_/w,p=k/R,A=_/2,g=k/2,i=C/2,P=w+1,c=R+1,a=0,x=0,K0=new v;for(let u=0;u<c;u++){let t=u*p-g;for(let $0=0;$0<P;$0++){let z0=$0*T-A;K0[L]=z0*O,K0[V]=t*z,K0[q]=i,Y.push(K0.x,K0.y,K0.z),K0[L]=0,K0[V]=0,K0[q]=C>0?1:-1,U.push(K0.x,K0.y,K0.z),G.push($0/w),G.push(1-u/R),a+=1}}for(let u=0;u<R;u++)for(let t=0;t<w;t++){let $0=E+t+P*u,z0=E+t+P*(u+1),o=E+(t+1)+P*(u+1),Q0=E+(t+1)+P*u;H.push($0,z0,Q0),H.push(z0,o,Q0),x+=6}X.addGroup(N,x,B),N+=x,E+=a}}copy(J){return super.copy(J),this.parameters=Object.assign({},J.parameters),this}static fromJSON(J){return new E7(J.width,J.height,J.depth,J.widthSegments,J.heightSegments,J.depthSegments)}}class J6 extends EJ{constructor(J=1,Q=32,$=0,Z=Math.PI*2){super();this.type="CircleGeometry",this.parameters={radius:J,segments:Q,thetaStart:$,thetaLength:Z},Q=Math.max(3,Q);let W=[],K=[],X=[],H=[],Y=new v,U=new L0;K.push(0,0,0),X.push(0,0,1),H.push(0.5,0.5);for(let G=0,E=3;G<=Q;G++,E+=3){let N=$+G/Q*Z;Y.x=J*Math.cos(N),Y.y=J*Math.sin(N),K.push(Y.x,Y.y,Y.z),X.push(0,0,1),U.x=(K[E]/J+1)/2,U.y=(K[E+1]/J+1)/2,H.push(U.x,U.y)}for(let G=1;G<=Q;G++)W.push(G,G+1,0);this.setIndex(W),this.setAttribute("position",new YJ(K,3)),this.setAttribute("normal",new YJ(X,3)),this.setAttribute("uv",new YJ(H,2))}copy(J){return super.copy(J),this.parameters=Object.assign({},J.parameters),this}static fromJSON(J){return new J6(J.radius,J.segments,J.thetaStart,J.thetaLength)}}class N7 extends EJ{constructor(J=1,Q=1,$=1,Z=32,W=1,K=!1,X=0,H=Math.PI*2){super();this.type="CylinderGeometry",this.parameters={radiusTop:J,radiusBottom:Q,height:$,radialSegments:Z,heightSegments:W,openEnded:K,thetaStart:X,thetaLength:H};let Y=this;Z=Math.floor(Z),W=Math.floor(W);let U=[],G=[],E=[],N=[],F=0,L=[],V=$/2,q=0;if(O(),K===!1){if(J>0)z(!0);if(Q>0)z(!1)}this.setIndex(U),this.setAttribute("position",new YJ(G,3)),this.setAttribute("normal",new YJ(E,3)),this.setAttribute("uv",new YJ(N,2));function O(){let _=new v,k=new v,C=0,w=(Q-J)/$;for(let R=0;R<=W;R++){let B=[],T=R/W,p=T*(Q-J)+J;for(let A=0;A<=Z;A++){let g=A/Z,i=g*H+X,P=Math.sin(i),c=Math.cos(i);k.x=p*P,k.y=-T*$+V,k.z=p*c,G.push(k.x,k.y,k.z),_.set(P,w,c).normalize(),E.push(_.x,_.y,_.z),N.push(g,1-T),B.push(F++)}L.push(B)}for(let R=0;R<Z;R++)for(let B=0;B<W;B++){let T=L[B][R],p=L[B+1][R],A=L[B+1][R+1],g=L[B][R+1];if(J>0||B!==0)U.push(T,p,g),C+=3;if(Q>0||B!==W-1)U.push(p,A,g),C+=3}Y.addGroup(q,C,0),q+=C}function z(_){let k=F,C=new L0,w=new v,R=0,B=_===!0?J:Q,T=_===!0?1:-1;for(let A=1;A<=Z;A++)G.push(0,V*T,0),E.push(0,T,0),N.push(0.5,0.5),F++;let p=F;for(let A=0;A<=Z;A++){let i=A/Z*H+X,P=Math.cos(i),c=Math.sin(i);w.x=B*c,w.y=V*T,w.z=B*P,G.push(w.x,w.y,w.z),E.push(0,T,0),C.x=P*0.5+0.5,C.y=c*0.5*T+0.5,N.push(C.x,C.y),F++}for(let A=0;A<Z;A++){let g=k+A,i=p+A;if(_===!0)U.push(i,i+1,g);else U.push(i+1,i,g);R+=3}Y.addGroup(q,R,_===!0?1:2),q+=R}}copy(J){return super.copy(J),this.parameters=Object.assign({},J.parameters),this}static fromJSON(J){return new N7(J.radiusTop,J.radiusBottom,J.height,J.radialSegments,J.heightSegments,J.openEnded,J.thetaStart,J.thetaLength)}}class H8 extends EJ{constructor(J=1,Q=1,$=1,Z=1){super();this.type="PlaneGeometry",this.parameters={width:J,height:Q,widthSegments:$,heightSegments:Z};let W=J/2,K=Q/2,X=Math.floor($),H=Math.floor(Z),Y=X+1,U=H+1,G=J/X,E=Q/H,N=[],F=[],L=[],V=[];for(let q=0;q<U;q++){let O=q*E-K;for(let z=0;z<Y;z++){let _=z*G-W;F.push(_,-O,0),L.push(0,0,1),V.push(z/X),V.push(1-q/H)}}for(let q=0;q<H;q++)for(let O=0;O<X;O++){let z=O+Y*q,_=O+Y*(q+1),k=O+1+Y*(q+1),C=O+1+Y*q;N.push(z,_,C),N.push(_,k,C)}this.setIndex(N),this.setAttribute("position",new YJ(F,3)),this.setAttribute("normal",new YJ(L,3)),this.setAttribute("uv",new YJ(V,2))}copy(J){return super.copy(J),this.parameters=Object.assign({},J.parameters),this}static fromJSON(J){return new H8(J.width,J.height,J.widthSegments,J.heightSegments)}}function P9(J){let Q={};for(let $ in J){Q[$]={};for(let Z in J[$]){let W=J[$][Z];if(bW(W))if(W.isRenderTargetTexture)C0("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),Q[$][Z]=null;else Q[$][Z]=W.clone();else if(Array.isArray(W))if(bW(W[0])){let K=[];for(let X=0,H=W.length;X<H;X++)K[X]=W[X].clone();Q[$][Z]=K}else Q[$][Z]=W.slice();else Q[$][Z]=W}}return Q}function bJ(J){let Q={};for(let $=0;$<J.length;$++){let Z=P9(J[$]);for(let W in Z)Q[W]=Z[W]}return Q}function bW(J){return J&&(J.isColor||J.isMatrix3||J.isMatrix4||J.isVector2||J.isVector3||J.isVector4||J.isTexture||J.isQuaternion)}function TY(J){let Q=[];for(let $=0;$<J.length;$++)Q.push(J[$].clone());return Q}function EZ(J){let Q=J.getRenderTarget();if(Q===null)return J.outputColorSpace;if(Q.isXRRenderTarget===!0)return Q.texture.colorSpace;return g0.workingColorSpace}var V8={clone:P9,merge:bJ},SY=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,jY=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`;class NJ extends sJ{constructor(J){super();if(this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=SY,this.fragmentShader=jY,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,J!==void 0)this.setValues(J)}copy(J){return super.copy(J),this.fragmentShader=J.fragmentShader,this.vertexShader=J.vertexShader,this.uniforms=P9(J.uniforms),this.uniformsGroups=TY(J.uniformsGroups),this.defines=Object.assign({},J.defines),this.wireframe=J.wireframe,this.wireframeLinewidth=J.wireframeLinewidth,this.fog=J.fog,this.lights=J.lights,this.clipping=J.clipping,this.extensions=Object.assign({},J.extensions),this.glslVersion=J.glslVersion,this.defaultAttributeValues=Object.assign({},J.defaultAttributeValues),this.index0AttributeName=J.index0AttributeName,this.uniformsNeedUpdate=J.uniformsNeedUpdate,this}toJSON(J){let Q=super.toJSON(J);Q.glslVersion=this.glslVersion,Q.uniforms={};for(let Z in this.uniforms){let K=this.uniforms[Z].value;if(K&&K.isTexture)Q.uniforms[Z]={type:"t",value:K.toJSON(J).uuid};else if(K&&K.isColor)Q.uniforms[Z]={type:"c",value:K.getHex()};else if(K&&K.isVector2)Q.uniforms[Z]={type:"v2",value:K.toArray()};else if(K&&K.isVector3)Q.uniforms[Z]={type:"v3",value:K.toArray()};else if(K&&K.isVector4)Q.uniforms[Z]={type:"v4",value:K.toArray()};else if(K&&K.isMatrix3)Q.uniforms[Z]={type:"m3",value:K.toArray()};else if(K&&K.isMatrix4)Q.uniforms[Z]={type:"m4",value:K.toArray()};else Q.uniforms[Z]={value:K}}if(Object.keys(this.defines).length>0)Q.defines=this.defines;Q.vertexShader=this.vertexShader,Q.fragmentShader=this.fragmentShader,Q.lights=this.lights,Q.clipping=this.clipping;let $={};for(let Z in this.extensions)if(this.extensions[Z]===!0)$[Z]=!0;if(Object.keys($).length>0)Q.extensions=$;return Q}fromJSON(J,Q){if(super.fromJSON(J,Q),J.uniforms!==void 0)for(let $ in J.uniforms){let Z=J.uniforms[$];switch(this.uniforms[$]={},Z.type){case"t":this.uniforms[$].value=Q[Z.value]||null;break;case"c":this.uniforms[$].value=new R0().setHex(Z.value);break;case"v2":this.uniforms[$].value=new L0().fromArray(Z.value);break;case"v3":this.uniforms[$].value=new v().fromArray(Z.value);break;case"v4":this.uniforms[$].value=new a0().fromArray(Z.value);break;case"m3":this.uniforms[$].value=new y0().fromArray(Z.value);break;case"m4":this.uniforms[$].value=new v0().fromArray(Z.value);break;default:this.uniforms[$].value=Z.value}}if(J.defines!==void 0)this.defines=J.defines;if(J.vertexShader!==void 0)this.vertexShader=J.vertexShader;if(J.fragmentShader!==void 0)this.fragmentShader=J.fragmentShader;if(J.glslVersion!==void 0)this.glslVersion=J.glslVersion;if(J.extensions!==void 0)for(let $ in J.extensions)this.extensions[$]=J.extensions[$];if(J.lights!==void 0)this.lights=J.lights;if(J.clipping!==void 0)this.clipping=J.clipping;return this}}class Q6 extends NJ{constructor(J){super(J);this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}}class q7 extends sJ{constructor(J){super();this.isMeshStandardMaterial=!0,this.type="MeshStandardMaterial",this.defines={STANDARD:""},this.color=new R0(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new R0(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=0,this.normalScale=new L0(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new f8,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(J)}copy(J){return super.copy(J),this.defines={STANDARD:""},this.color.copy(J.color),this.roughness=J.roughness,this.metalness=J.metalness,this.map=J.map,this.lightMap=J.lightMap,this.lightMapIntensity=J.lightMapIntensity,this.aoMap=J.aoMap,this.aoMapIntensity=J.aoMapIntensity,this.emissive.copy(J.emissive),this.emissiveMap=J.emissiveMap,this.emissiveIntensity=J.emissiveIntensity,this.bumpMap=J.bumpMap,this.bumpScale=J.bumpScale,this.normalMap=J.normalMap,this.normalMapType=J.normalMapType,this.normalScale.copy(J.normalScale),this.displacementMap=J.displacementMap,this.displacementScale=J.displacementScale,this.displacementBias=J.displacementBias,this.roughnessMap=J.roughnessMap,this.metalnessMap=J.metalnessMap,this.alphaMap=J.alphaMap,this.envMap=J.envMap,this.envMapRotation.copy(J.envMapRotation),this.envMapIntensity=J.envMapIntensity,this.wireframe=J.wireframe,this.wireframeLinewidth=J.wireframeLinewidth,this.wireframeLinecap=J.wireframeLinecap,this.wireframeLinejoin=J.wireframeLinejoin,this.flatShading=J.flatShading,this.fog=J.fog,this}}class iJ extends q7{constructor(J){super();this.isMeshPhysicalMaterial=!0,this.defines={STANDARD:"",PHYSICAL:""},this.type="MeshPhysicalMaterial",this.anisotropyRotation=0,this.anisotropyMap=null,this.clearcoatMap=null,this.clearcoatRoughness=0,this.clearcoatRoughnessMap=null,this.clearcoatNormalScale=new L0(1,1),this.clearcoatNormalMap=null,this.diffuseRoughnessMap=null,this.ior=1.5,Object.defineProperty(this,"reflectivity",{get:function(){return d0(2.5*(this.ior-1)/(this.ior+1),0,1)},set:function(Q){this.ior=(1+0.4*Q)/(1-0.4*Q)}}),this.iridescenceMap=null,this.iridescenceIOR=1.3,this.iridescenceThicknessMinimum=100,this.iridescenceThicknessMaximum=400,this.iridescenceThicknessMap=null,this.sheenColor=new R0(0),this.sheenColorMap=null,this.sheenRoughness=1,this.sheenRoughnessMap=null,this.transmissionMap=null,this.thickness=0,this.thicknessMap=null,this.attenuationDistance=1/0,this.attenuationColor=new R0(1,1,1),this.specularIntensity=1,this.specularIntensityMap=null,this.specularColor=new R0(1,1,1),this.specularColorMap=null,this._anisotropy=0,this._clearcoat=0,this._diffuseRoughness=0,this._dispersion=0,this._iridescence=0,this._retroreflectivity=0,this._sheen=0,this._transmission=0,this.setValues(J)}get anisotropy(){return this._anisotropy}set anisotropy(J){if(this._anisotropy>0!==J>0)this.version++;this._anisotropy=J}get clearcoat(){return this._clearcoat}set clearcoat(J){if(this._clearcoat>0!==J>0)this.version++;this._clearcoat=J}get diffuseRoughness(){return this._diffuseRoughness}set diffuseRoughness(J){if(this._diffuseRoughness>0!==J>0)this.version++;this._diffuseRoughness=J}get iridescence(){return this._iridescence}set iridescence(J){if(this._iridescence>0!==J>0)this.version++;this._iridescence=J}get dispersion(){return this._dispersion}set dispersion(J){if(this._dispersion>0!==J>0)this.version++;this._dispersion=J}get retroreflectivity(){return this._retroreflectivity}set retroreflectivity(J){if(this._retroreflectivity>0!==J>0)this.version++;this._retroreflectivity=J}get sheen(){return this._sheen}set sheen(J){if(this._sheen>0!==J>0)this.version++;this._sheen=J}get transmission(){return this._transmission}set transmission(J){if(this._transmission>0!==J>0)this.version++;this._transmission=J}get iridescenceThicknessRange(){return M9('MeshPhysicalMaterial: The "iridescenceThicknessRange" property has been replaced by "iridescenceThicknessMinimum" and "iridescenceThicknessMaximum".'),[this.iridescenceThicknessMinimum,this.iridescenceThicknessMaximum]}set iridescenceThicknessRange(J){M9('MeshPhysicalMaterial: The "iridescenceThicknessRange" property has been replaced by "iridescenceThicknessMinimum" and "iridescenceThicknessMaximum".'),this.iridescenceThicknessMinimum=J[0],this.iridescenceThicknessMaximum=J[1]}copy(J){return super.copy(J),this.defines={STANDARD:"",PHYSICAL:""},this.anisotropy=J.anisotropy,this.anisotropyRotation=J.anisotropyRotation,this.anisotropyMap=J.anisotropyMap,this.clearcoat=J.clearcoat,this.clearcoatMap=J.clearcoatMap,this.clearcoatRoughness=J.clearcoatRoughness,this.clearcoatRoughnessMap=J.clearcoatRoughnessMap,this.clearcoatNormalMap=J.clearcoatNormalMap,this.clearcoatNormalScale.copy(J.clearcoatNormalScale),this.diffuseRoughness=J.diffuseRoughness,this.diffuseRoughnessMap=J.diffuseRoughnessMap,this.dispersion=J.dispersion,this.ior=J.ior,this.iridescence=J.iridescence,this.iridescenceMap=J.iridescenceMap,this.iridescenceIOR=J.iridescenceIOR,this.iridescenceThicknessMinimum=J.iridescenceThicknessMinimum,this.iridescenceThicknessMaximum=J.iridescenceThicknessMaximum,this.iridescenceThicknessMap=J.iridescenceThicknessMap,this.retroreflectivity=J.retroreflectivity,this.sheen=J.sheen,this.sheenColor.copy(J.sheenColor),this.sheenColorMap=J.sheenColorMap,this.sheenRoughness=J.sheenRoughness,this.sheenRoughnessMap=J.sheenRoughnessMap,this.transmission=J.transmission,this.transmissionMap=J.transmissionMap,this.thickness=J.thickness,this.thicknessMap=J.thicknessMap,this.attenuationDistance=J.attenuationDistance,this.attenuationColor.copy(J.attenuationColor),this.specularIntensity=J.specularIntensity,this.specularIntensityMap=J.specularIntensityMap,this.specularColor.copy(J.specularColor),this.specularColorMap=J.specularColorMap,this}}class NZ extends sJ{constructor(J){super();this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=3200,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(J)}copy(J){return super.copy(J),this.depthPacking=J.depthPacking,this.map=J.map,this.alphaMap=J.alphaMap,this.displacementMap=J.displacementMap,this.displacementScale=J.displacementScale,this.displacementBias=J.displacementBias,this.wireframe=J.wireframe,this.wireframeLinewidth=J.wireframeLinewidth,this}}class qZ extends sJ{constructor(J){super();this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(J)}copy(J){return super.copy(J),this.map=J.map,this.alphaMap=J.alphaMap,this.displacementMap=J.displacementMap,this.displacementScale=J.displacementScale,this.displacementBias=J.displacementBias,this}}function t8(J,Q){if(!J||J.constructor===Q)return J;if(typeof Q.BYTES_PER_ELEMENT==="number")return new Q(J);return Array.prototype.slice.call(J)}function S7(J){return J!==void 0&&J.inTangents!==void 0&&J.outTangents!==void 0}function vY(J){function Q(W,K){return J[W]-J[K]}let $=J.length,Z=new Array($);for(let W=0;W!==$;++W)Z[W]=W;return Z.sort(Q),Z}function xW(J,Q,$){let Z=J.length,W=new J.constructor(Z);for(let K=0,X=0;X!==Z;++K){let H=$[K]*Q;for(let Y=0;Y!==Q;++Y)W[X++]=J[H+Y]}return W}function yY(J,Q,$,Z){let W=1,K=J[0];while(K!==void 0&&K[Z]===void 0)K=J[W++];if(K===void 0)return;let X=K[Z];if(X===void 0)return;if(Array.isArray(X))do{if(X=K[Z],X!==void 0)Q.push(K.time),$.push(...X);K=J[W++]}while(K!==void 0);else if(X.toArray!==void 0)do{if(X=K[Z],X!==void 0)Q.push(K.time),X.toArray($,$.length);K=J[W++]}while(K!==void 0);else do{if(X=K[Z],X!==void 0)Q.push(K.time),$.push(X);K=J[W++]}while(K!==void 0)}class d8{constructor(J,Q,$,Z){this.parameterPositions=J,this._cachedIndex=0,this.resultBuffer=Z!==void 0?Z:new Q.constructor($),this.sampleValues=Q,this.valueSize=$,this.settings=null,this.DefaultSettings_={}}evaluate(J){let Q=this.parameterPositions,$=this._cachedIndex,Z=Q[$],W=Q[$-1];$:{J:{let K;Q:{Z:if(!(J<Z)){for(let X=$+2;;){if(Z===void 0){if(J<W)break Z;return $=Q.length,this._cachedIndex=$,this.copySampleValue_($-1)}if($===X)break;if(W=Z,Z=Q[++$],J<Z)break J}K=Q.length;break Q}if(!(J>=W)){let X=Q[1];if(J<X)$=2,W=X;for(let H=$-2;;){if(W===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if($===H)break;if(Z=W,W=Q[--$-1],J>=W)break J}K=$,$=0;break Q}break $}while($<K){let X=$+K>>>1;if(J<Q[X])K=X;else $=X+1}if(Z=Q[$],W=Q[$-1],W===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(Z===void 0)return $=Q.length,this._cachedIndex=$,this.copySampleValue_($-1)}this._cachedIndex=$,this.intervalChanged_($,W,Z)}return this.interpolate_($,W,J,Z)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(J){let Q=this.resultBuffer,$=this.sampleValues,Z=this.valueSize,W=J*Z;for(let K=0;K!==Z;++K)Q[K]=$[W+K];return Q}interpolate_(){throw new Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}}class FZ extends d8{constructor(J,Q,$,Z){super(J,Q,$,Z);this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:2400,endingEnd:2400}}intervalChanged_(J,Q,$){let Z=this.parameterPositions,W=J-2,K=J+1,X=Z[W],H=Z[K];if(X===void 0)switch(this.getSettings_().endingStart){case 2401:W=J,X=2*Q-$;break;case 2402:W=Z.length-2,X=Q+Z[W]-Z[W+1];break;default:W=J,X=$}if(H===void 0)switch(this.getSettings_().endingEnd){case 2401:K=J,H=2*$-Q;break;case 2402:K=1,H=$+Z[1]-Z[0];break;default:K=J-1,H=Q}let Y=($-Q)*0.5,U=this.valueSize;this._weightPrev=Y/(Q-X),this._weightNext=Y/(H-$),this._offsetPrev=W*U,this._offsetNext=K*U}interpolate_(J,Q,$,Z){let W=this.resultBuffer,K=this.sampleValues,X=this.valueSize,H=J*X,Y=H-X,U=this._offsetPrev,G=this._offsetNext,E=this._weightPrev,N=this._weightNext,F=($-Q)/(Z-Q),L=F*F,V=L*F,q=-E*V+2*E*L-E*F,O=(1+E)*V+(-1.5-2*E)*L+(-0.5+E)*F+1,z=(-1-N)*V+(1.5+N)*L+0.5*F,_=N*V-N*L;for(let k=0;k!==X;++k)W[k]=q*K[U+k]+O*K[Y+k]+z*K[H+k]+_*K[G+k];return W}}class OZ extends d8{constructor(J,Q,$,Z){super(J,Q,$,Z)}interpolate_(J,Q,$,Z){let W=this.resultBuffer,K=this.sampleValues,X=this.valueSize,H=J*X,Y=H-X,U=($-Q)/(Z-Q),G=1-U;for(let E=0;E!==X;++E)W[E]=K[Y+E]*G+K[H+E]*U;return W}}class RZ extends d8{constructor(J,Q,$,Z){super(J,Q,$,Z)}interpolate_(J){return this.copySampleValue_(J-1)}}class LZ extends d8{interpolate_(J,Q,$,Z){let W=this.resultBuffer,K=this.sampleValues,X=this.valueSize,H=J*X,Y=H-X,U=this.inTangents,G=this.outTangents;if(!U||!G){let F=($-Q)/(Z-Q),L=1-F;for(let V=0;V!==X;++V)W[V]=K[Y+V]*L+K[H+V]*F;return W}let E=X*2,N=J-1;for(let F=0;F!==X;++F){let L=K[Y+F],V=K[H+F],q=N*E+F*2,O=G[q],z=G[q+1],_=J*E+F*2,k=U[_],C=U[_+1],w=fY($,Q,O,k,Z);W[F]=cK(w,L,z,C,V)}return W}}function cK(J,Q,$,Z,W){let K=1-J;return K*K*K*Q+3*K*K*J*$+3*K*J*J*Z+J*J*J*W}function hY(J,Q,$,Z,W){let K=1-J;return 3*K*K*($-Q)+6*K*J*(Z-$)+3*J*J*(W-Z)}function fY(J,Q,$,Z,W){let K=(J-Q)/(W-Q);for(let X=0;X<8;X++){let H=cK(K,Q,$,Z,W)-J;if(Math.abs(H)<0.0000000001)break;let Y=hY(K,Q,$,Z,W);if(Math.abs(Y)<0.0000000001)break;K=Math.max(0,Math.min(1,K-H/Y))}return K}class Q8{constructor(J,Q,$,Z){if(J===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(Q===void 0||Q.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+J);this.name=J,this.times=t8(Q,this.TimeBufferType),this.values=t8($,this.ValueBufferType),this.setInterpolation(Z||this.DefaultInterpolation)}static toJSON(J){let Q=J.constructor,$;if(Q.toJSON!==this.toJSON)$=Q.toJSON(J);else{$={name:J.name,times:t8(J.times,Array),values:t8(J.values,Array)};let Z=J.getInterpolation();if(Z!==J.DefaultInterpolation)$.interpolation=Z;if(S7(J.settings))$.settings={inTangents:t8(J.settings.inTangents,Array),outTangents:t8(J.settings.outTangents,Array)}}return $.type=J.ValueTypeName,$}InterpolantFactoryMethodDiscrete(J){return new RZ(this.times,this.values,this.getValueSize(),J)}InterpolantFactoryMethodLinear(J){return new OZ(this.times,this.values,this.getValueSize(),J)}InterpolantFactoryMethodSmooth(J){return new FZ(this.times,this.values,this.getValueSize(),J)}InterpolantFactoryMethodBezier(J){let Q=new LZ(this.times,this.values,this.getValueSize(),J);if(this.settings)Q.inTangents=this.settings.inTangents,Q.outTangents=this.settings.outTangents;return Q}setInterpolation(J){let Q;switch(J){case 2300:Q=this.InterpolantFactoryMethodDiscrete;break;case 2301:Q=this.InterpolantFactoryMethodLinear;break;case 2302:Q=this.InterpolantFactoryMethodSmooth;break;case 2303:Q=this.InterpolantFactoryMethodBezier;break}if(Q===void 0){let $="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(J!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error($);return C0("KeyframeTrack:",$),this}return this.createInterpolant=Q,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return 2300;case this.InterpolantFactoryMethodLinear:return 2301;case this.InterpolantFactoryMethodSmooth:return 2302;case this.InterpolantFactoryMethodBezier:return 2303}}getValueSize(){return this.values.length/this.times.length}shift(J){if(J!==0){let Q=this.times;for(let $=0,Z=Q.length;$!==Z;++$)Q[$]+=J;if(S7(this.settings))gW(this.settings.inTangents,J),gW(this.settings.outTangents,J)}return this}scale(J){if(J!==1){let Q=this.times;for(let $=0,Z=Q.length;$!==Z;++$)Q[$]*=J;if(S7(this.settings))pW(this.settings.inTangents,J),pW(this.settings.outTangents,J)}return this}trim(J,Q){let $=this.times,Z=$.length,W=0,K=Z-1;while(W!==Z&&$[W]<J)++W;while(K!==-1&&$[K]>Q)--K;if(++K,W!==0||K!==Z){if(W>=K)K=Math.max(K,1),W=K-1;let X=this.getValueSize();this.times=$.slice(W,K),this.values=this.values.slice(W*X,K*X)}return this}validate(){let J=!0,Q=this.getValueSize();if(Q-Math.floor(Q)!==0)j0("KeyframeTrack: Invalid value size in track.",this),J=!1;let $=this.times,Z=this.values,W=$.length;if(W===0)j0("KeyframeTrack: Track is empty.",this),J=!1;let K=null;for(let X=0;X!==W;X++){let H=$[X];if(typeof H==="number"&&isNaN(H)){j0("KeyframeTrack: Time is not a valid number.",this,X,H),J=!1;break}if(K!==null&&K>H){j0("KeyframeTrack: Out of order keys.",this,X,H,K),J=!1;break}K=H}if(Z!==void 0){if(sH(Z))for(let X=0,H=Z.length;X!==H;++X){let Y=Z[X];if(isNaN(Y)){j0("KeyframeTrack: Value is not a valid number.",this,X,Y),J=!1;break}}}return J}optimize(){let J=this.times.slice(),Q=this.values.slice(),$=this.getValueSize(),Z=this.getInterpolation()===2302,W=J.length-1,K=1;for(let X=1;X<W;++X){let H=!1,Y=J[X],U=J[X+1];if(Y!==U&&(X!==1||Y!==J[0]))if(!Z){let G=X*$,E=G-$,N=G+$;for(let F=0;F!==$;++F){let L=Q[G+F];if(L!==Q[E+F]||L!==Q[N+F]){H=!0;break}}}else H=!0;if(H){if(X!==K){J[K]=J[X];let G=X*$,E=K*$;for(let N=0;N!==$;++N)Q[E+N]=Q[G+N]}++K}}if(W>0){J[K]=J[W];for(let X=W*$,H=K*$,Y=0;Y!==$;++Y)Q[H+Y]=Q[X+Y];++K}if(K!==J.length)this.times=J.slice(0,K),this.values=Q.slice(0,K*$);else this.times=J,this.values=Q;return this}clone(){let J=this.times.slice(),Q=this.values.slice(),Z=new this.constructor(this.name,J,Q);if(Z.createInterpolant=this.createInterpolant,S7(this.settings))Z.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()};return Z}}function gW(J,Q){for(let $=0,Z=J.length;$!==Z;$+=2)J[$]+=Q}function pW(J,Q){for(let $=0,Z=J.length;$!==Z;$+=2)J[$]*=Q}Q8.prototype.ValueTypeName="";Q8.prototype.TimeBufferType=Float32Array;Q8.prototype.ValueBufferType=Float32Array;Q8.prototype.DefaultInterpolation=2301;class K9 extends Q8{constructor(J,Q,$){super(J,Q,$)}}K9.prototype.ValueTypeName="bool";K9.prototype.ValueBufferType=Array;K9.prototype.DefaultInterpolation=2300;K9.prototype.InterpolantFactoryMethodLinear=void 0;K9.prototype.InterpolantFactoryMethodSmooth=void 0;class MQ extends Q8{constructor(J,Q,$,Z){super(J,Q,$,Z)}}MQ.prototype.ValueTypeName="color";class X9 extends Q8{constructor(J,Q,$,Z){super(J,Q,$,Z)}}X9.prototype.ValueTypeName="number";class DZ extends d8{constructor(J,Q,$,Z){super(J,Q,$,Z)}interpolate_(J,Q,$,Z){let W=this.resultBuffer,K=this.sampleValues,X=this.valueSize,H=($-Q)/(Z-Q),Y=J*X;for(let U=Y+X;Y!==U;Y+=4)K8.slerpFlat(W,0,K,Y-X,K,Y,H);return W}}class H9 extends Q8{constructor(J,Q,$,Z){super(J,Q,$,Z)}InterpolantFactoryMethodLinear(J){return new DZ(this.times,this.values,this.getValueSize(),J)}}H9.prototype.ValueTypeName="quaternion";H9.prototype.InterpolantFactoryMethodSmooth=void 0;class Y9 extends Q8{constructor(J,Q,$){super(J,Q,$)}}Y9.prototype.ValueTypeName="string";Y9.prototype.ValueBufferType=Array;Y9.prototype.DefaultInterpolation=2300;Y9.prototype.InterpolantFactoryMethodLinear=void 0;Y9.prototype.InterpolantFactoryMethodSmooth=void 0;class A9 extends Q8{constructor(J,Q,$,Z){super(J,Q,$,Z)}}A9.prototype.ValueTypeName="vector";class VQ{constructor(J="",Q=-1,$=[],Z=2500){if(this.name=J,this.tracks=$,this.duration=Q,this.blendMode=Z,this.uuid=z8(),this.userData={},this.duration<0)this.resetDuration()}static parse(J){let Q=[],$=J.tracks,Z=1/(J.fps||1);for(let K=0,X=$.length;K!==X;++K)Q.push(xY($[K]).scale(Z));let W=new this(J.name,J.duration,Q,J.blendMode);return W.uuid=J.uuid,W.userData=JSON.parse(J.userData||"{}"),W}static toJSON(J){let Q=[],$=J.tracks,Z={name:J.name,duration:J.duration,tracks:Q,uuid:J.uuid,blendMode:J.blendMode,userData:JSON.stringify(J.userData)};for(let W=0,K=$.length;W!==K;++W)Q.push(Q8.toJSON($[W]));return Z}static CreateFromMorphTargetSequence(J,Q,$,Z){let W=Q.length,K=[];for(let X=0;X<W;X++){let H=[],Y=[];H.push((X+W-1)%W,X,(X+1)%W),Y.push(0,1,0);let U=vY(H);if(H=xW(H,1,U),Y=xW(Y,1,U),!Z&&H[0]===0)H.push(W),Y.push(Y[0]);K.push(new X9(".morphTargetInfluences["+Q[X].name+"]",H,Y).scale(1/$))}return new this(J,-1,K)}static findByName(J,Q){let $=J;if(!Array.isArray(J)){let Z=J;$=Z.geometry&&Z.geometry.animations||Z.animations}for(let Z=0;Z<$.length;Z++)if($[Z].name===Q)return $[Z];return null}static CreateClipsFromMorphTargetSequences(J,Q,$){let Z={},W=/^([\w-]*?)([\d]+)$/;for(let X=0,H=J.length;X<H;X++){let Y=J[X],U=Y.name.match(W);if(U&&U.length>1){let G=U[1],E=Z[G];if(!E)Z[G]=E=[];E.push(Y)}}let K=[];for(let X in Z)K.push(this.CreateFromMorphTargetSequence(X,Z[X],Q,$));return K}resetDuration(){let J=this.tracks,Q=0;for(let $=0,Z=J.length;$!==Z;++$){let W=this.tracks[$];Q=Math.max(Q,W.times[W.times.length-1])}return this.duration=Q,this}trim(){for(let J=0;J<this.tracks.length;J++)this.tracks[J].trim(0,this.duration);return this}validate(){let J=!0;for(let Q=0;Q<this.tracks.length;Q++)J=J&&this.tracks[Q].validate();return J}optimize(){for(let J=0;J<this.tracks.length;J++)this.tracks[J].optimize();return this}clone(){let J=[];for(let $=0;$<this.tracks.length;$++)J.push(this.tracks[$].clone());let Q=new this.constructor(this.name,this.duration,J,this.blendMode);return Q.userData=JSON.parse(JSON.stringify(this.userData)),Q}toJSON(){return this.constructor.toJSON(this)}}function bY(J){switch(J.toLowerCase()){case"scalar":case"double":case"float":case"number":case"integer":return X9;case"vector":case"vector2":case"vector3":case"vector4":return A9;case"color":return MQ;case"quaternion":return H9;case"bool":case"boolean":return K9;case"string":return Y9}throw new Error("THREE.KeyframeTrack: Unsupported typeName: "+J)}function xY(J){if(J.type===void 0)throw new Error("THREE.KeyframeTrack: track type undefined, can not parse");let Q=bY(J.type);if(J.times===void 0){let Z=[],W=[];yY(J.keys,Z,W,"value"),J.times=Z,J.values=W}let $;if(Q.parse!==void 0)$=Q.parse(J);else $=new Q(J.name,J.times,J.values,J.interpolation);if(S7(J.settings))$.settings={inTangents:t8(J.settings.inTangents,Float32Array),outTangents:t8(J.settings.outTangents,Float32Array)};return $}var B8={enabled:!1,files:{},add:function(J,Q){if(this.enabled===!1)return;if(mW(J))return;this.files[J]=Q},get:function(J){if(this.enabled===!1)return;if(mW(J))return;return this.files[J]},remove:function(J){delete this.files[J]},clear:function(){this.files={}}};function mW(J){try{let Q=J.slice(J.indexOf(":")+1);return new URL(Q).protocol==="blob:"}catch(Q){return!1}}class MZ{constructor(J,Q,$){let Z=this,W=!1,K=0,X=0,H=void 0,Y=[];this.onStart=void 0,this.onLoad=J,this.onProgress=Q,this.onError=$,this._abortController=null,this.itemStart=function(U){if(X++,W===!1){if(Z.onStart!==void 0)Z.onStart(U,K,X)}W=!0},this.itemEnd=function(U){if(K++,Z.onProgress!==void 0)Z.onProgress(U,K,X);if(K===X){if(W=!1,Z.onLoad!==void 0)Z.onLoad()}},this.itemError=function(U){if(Z.onError!==void 0)Z.onError(U)},this.resolveURL=function(U){if(U=U.normalize("NFC"),H)return H(U);return U},this.setURLModifier=function(U){return H=U,this},this.addHandler=function(U,G){return Y.push(U,G),this},this.removeHandler=function(U){let G=Y.indexOf(U);if(G!==-1)Y.splice(G,2);return this},this.getHandler=function(U){for(let G=0,E=Y.length;G<E;G+=2){let N=Y[G],F=Y[G+1];if(N.global)N.lastIndex=0;if(N.test(U))return F}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){if(!this._abortController)this._abortController=new AbortController;return this._abortController}}var nK=new MZ;class u8{constructor(J){if(this.manager=J!==void 0?J:nK,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},this.priority="auto",this.cache="default",typeof __THREE_DEVTOOLS__!=="undefined")__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(J,Q){let $=this;return new Promise(function(Z,W){$.load(J,Z,Q,W)})}parse(){}setCrossOrigin(J){return this.crossOrigin=J,this}setWithCredentials(J){return this.withCredentials=J,this}setPath(J){return this.path=J,this}setResourcePath(J){return this.resourcePath=J,this}setRequestHeader(J){return this.requestHeader=J,this}setPriority(J){return this.priority=J,this}setCache(J){return this.cache=J,this}abort(){return this}}u8.DEFAULT_MATERIAL_NAME="__DEFAULT";var y8={};class sK extends Error{constructor(J,Q){super(J);this.response=Q}}class $6 extends u8{constructor(J){super(J);this.mimeType="",this.responseType="",this._abortController=new AbortController}load(J,Q,$,Z){if(J===void 0)J="";if(this.path!==void 0)J=this.path+J;J=this.manager.resolveURL(J);let W=B8.get(`file:${J}`);if(W!==void 0){this.manager.itemStart(J),setTimeout(()=>{if(Q)Q(W);this.manager.itemEnd(J)},0);return}if(y8[J]!==void 0){y8[J].push({onLoad:Q,onProgress:$,onError:Z});return}y8[J]=[],y8[J].push({onLoad:Q,onProgress:$,onError:Z});let K=new Request(J,{headers:new Headers(this.requestHeader),credentials:this.withCredentials?"include":"same-origin",priority:this.priority,cache:this.cache,signal:typeof AbortSignal.any==="function"?AbortSignal.any([this._abortController.signal,this.manager.abortController.signal]):this._abortController.signal}),X=this.mimeType,H=this.responseType;fetch(K).then((Y)=>{if(Y.status===200||Y.status===0){if(Y.status===0)C0("FileLoader: HTTP Status 0 received.");if(typeof ReadableStream==="undefined"||Y.body===void 0||Y.body.getReader===void 0)return Y;let U=y8[J],G=Y.body.getReader(),E=Y.headers.get("X-File-Size")||Y.headers.get("Content-Length"),N=E?parseInt(E):0,F=N!==0,L=0,V=new ReadableStream({start(q){O();function O(){G.read().then(({done:z,value:_})=>{if(z)q.close();else{L+=_.byteLength;let k=new ProgressEvent("progress",{lengthComputable:F,loaded:L,total:N});for(let C=0,w=U.length;C<w;C++){let R=U[C];if(R.onProgress)R.onProgress(k)}q.enqueue(_),O()}},(z)=>{q.error(z)})}}});return new Response(V)}else throw new sK(`fetch for "${Y.url}" responded with ${Y.status}: ${Y.statusText}`,Y)}).then((Y)=>{switch(H){case"arraybuffer":return Y.arrayBuffer();case"blob":return Y.blob();case"document":return Y.text().then((U)=>{return new DOMParser().parseFromString(U,X)});case"json":return Y.json();default:if(X==="")return Y.text();else{let G=/charset="?([^;"\s]*)"?/i.exec(X),E=G&&G[1]?G[1].toLowerCase():void 0,N=new TextDecoder(E);return Y.arrayBuffer().then((F)=>N.decode(F))}}}).then((Y)=>{B8.add(`file:${J}`,Y);let U=y8[J];delete y8[J];for(let G=0,E=U.length;G<E;G++){let N=U[G];if(N.onLoad)N.onLoad(Y)}}).catch((Y)=>{let U=y8[J];if(U===void 0)throw this.manager.itemError(J),Y;delete y8[J];for(let G=0,E=U.length;G<E;G++){let N=U[G];if(N.onError)N.onError(Y)}this.manager.itemError(J)}).finally(()=>{this.manager.itemEnd(J)}),this.manager.itemStart(J)}setResponseType(J){return this.responseType=J,this}setMimeType(J){return this.mimeType=J,this}abort(){return this._abortController.abort(),this._abortController=new AbortController,this}}var i9=new WeakMap;class VZ extends u8{constructor(J){super(J)}load(J,Q,$,Z){if(this.path!==void 0)J=this.path+J;J=this.manager.resolveURL(J);let W=this,K=B8.get(`image:${J}`);if(K!==void 0){if(K.complete===!0)W.manager.itemStart(J),setTimeout(function(){if(Q)Q(K);W.manager.itemEnd(J)},0);else{let G=i9.get(K);if(G===void 0)G=[],i9.set(K,G);G.push({onLoad:Q,onError:Z})}return K}let X=t9("img");function H(){if(U(),Q)Q(this);let G=i9.get(this)||[];for(let E=0;E<G.length;E++){let N=G[E];if(N.onLoad)N.onLoad(this)}i9.delete(this),W.manager.itemEnd(J)}function Y(G){if(U(),Z)Z(G);B8.remove(`image:${J}`);let E=i9.get(this)||[];for(let N=0;N<E.length;N++){let F=E[N];if(F.onError)F.onError(G)}i9.delete(this),W.manager.itemError(J),W.manager.itemEnd(J)}function U(){X.removeEventListener("load",H,!1),X.removeEventListener("error",Y,!1)}if(X.addEventListener("load",H,!1),X.addEventListener("error",Y,!1),J.slice(0,5)!=="data:"){if(this.crossOrigin!==void 0)X.crossOrigin=this.crossOrigin}return B8.add(`image:${J}`,X),W.manager.itemStart(J),X.fetchPriority=this.priority,X.src=J,X}}class kQ extends u8{constructor(J){super(J)}load(J,Q,$,Z){let W=new FJ,K=new VZ(this.manager);return K.setPriority(this.priority),K.setCache(this.cache),K.setCrossOrigin(this.crossOrigin),K.setPath(this.path),K.load(J,function(X){if(W.image=X,W.needsUpdate=!0,Q!==void 0)Q(W)},$,Z),W}}class Z6 extends KJ{static registerNode(J){this.prototype._lightNode=J}constructor(J,Q=1){super();this.isLight=!0,this.type="Light",this.color=new R0(J),this.intensity=Q}copy(J,Q){return super.copy(J,Q),this.color.copy(J.color),this.intensity=J.intensity,this}toJSON(J){let Q=super.toJSON(J);return Q.object.color=this.color.getHex(),Q.object.intensity=this.intensity,Q}}var X$=new v0,lW=new v,dW=new v;class W6{constructor(J){this.camera=J,this.intensity=1,this.bias=0,this.biasNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new L0(512,512),this.mapType=1009,this.map=null,this.mapPass=null,this.matrix=new v0,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new k9,this._frameExtents=new L0(1,1),this._viewportCount=1,this._viewports=[new a0(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(J){let Q=this.camera;lW.setFromMatrixPosition(J.matrixWorld),Q.position.copy(lW),dW.setFromMatrixPosition(J.target.matrixWorld),Q.lookAt(dW),Q.updateMatrixWorld(),this._updateMatrix(Q,this.matrix,this._frustum)}_updateMatrix(J,Q,$,Z){X$.multiplyMatrices(J.projectionMatrix,J.matrixWorldInverse),$.setFromProjectionMatrix(X$,J.coordinateSystem,J.reversedDepth);let W=this._frameExtents,K=Z?Z.z/W.x:1,X=Z?Z.w/W.y:1,H=Z?Z.x/W.x:0,Y=Z?Z.y/W.y:0;if(J.coordinateSystem===2001||J.reversedDepth)Q.set(0.5*K,0,0,0.5*K+H,0,0.5*X,0,0.5*X+Y,0,0,1,0,0,0,0,1);else Q.set(0.5*K,0,0,0.5*K+H,0,0.5*X,0,0.5*X+Y,0,0,0.5,0.5,0,0,0,1);Q.multiply(X$)}getViewport(J){return this._viewports[J]}getFrameExtents(){return this._frameExtents}dispose(){if(this.map)this.map.dispose();if(this.mapPass)this.mapPass.dispose()}copy(J){return this.camera=J.camera.clone(),this.intensity=J.intensity,this.bias=J.bias,this.radius=J.radius,this.autoUpdate=J.autoUpdate,this.needsUpdate=J.needsUpdate,this.normalBias=J.normalBias,this.blurSamples=J.blurSamples,this.mapSize.copy(J.mapSize),this.mapType=J.mapType,this.biasNode=J.biasNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let J={};return J.intensity=this.intensity,J.bias=this.bias,J.normalBias=this.normalBias,J.radius=this.radius,J.blurSamples=this.blurSamples,J.mapSize=this.mapSize.toArray(),J.mapType=this.mapType,J.camera=this.camera.toJSON(!1).object,delete J.camera.matrix,J}}var l6=new v,d6=new K8,k8=new v;class BQ extends KJ{constructor(){super();this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new v0,this.projectionMatrix=new v0,this.projectionMatrixInverse=new v0,this.coordinateSystem=2000,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(J,Q){return super.copy(J,Q),this.matrixWorldInverse.copy(J.matrixWorldInverse),this.projectionMatrix.copy(J.projectionMatrix),this.projectionMatrixInverse.copy(J.projectionMatrixInverse),this.coordinateSystem=J.coordinateSystem,this}getWorldDirection(J){return super.getWorldDirection(J).negate()}updateMatrixWorld(J){if(super.updateMatrixWorld(J),this.matrixWorld.decompose(l6,d6,k8),k8.x===1&&k8.y===1&&k8.z===1)this.matrixWorldInverse.copy(this.matrixWorld).invert();else this.matrixWorldInverse.compose(l6,d6,k8.set(1,1,1)).invert()}updateWorldMatrix(J,Q,$=!1){if(super.updateWorldMatrix(J,Q,$),this.matrixWorld.decompose(l6,d6,k8),k8.x===1&&k8.y===1&&k8.z===1)this.matrixWorldInverse.copy(this.matrixWorld).invert();else this.matrixWorldInverse.compose(l6,d6,k8.set(1,1,1)).invert()}clone(){return new this.constructor().copy(this)}}var r8=new v,uW=new L0,cW=new L0;class wJ extends BQ{constructor(J=50,Q=1,$=0.1,Z=2000){super();this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=J,this.zoom=1,this.near=$,this.far=Z,this.focus=10,this.aspect=Q,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(J,Q){return super.copy(J,Q),this.fov=J.fov,this.zoom=J.zoom,this.near=J.near,this.far=J.far,this.focus=J.focus,this.aspect=J.aspect,this.view=J.view===null?null:Object.assign({},J.view),this.filmGauge=J.filmGauge,this.filmOffset=J.filmOffset,this}setFocalLength(J){let Q=0.5*this.getFilmHeight()/J;this.fov=V9*2*Math.atan(Q),this.updateProjectionMatrix()}getFocalLength(){let J=Math.tan(j7*0.5*this.fov);return 0.5*this.getFilmHeight()/J}getEffectiveFOV(){return V9*2*Math.atan(Math.tan(j7*0.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(J,Q,$){r8.set(-1,-1,0.5).applyMatrix4(this.projectionMatrixInverse),Q.set(r8.x,r8.y).multiplyScalar(-J/r8.z),r8.set(1,1,0.5).applyMatrix4(this.projectionMatrixInverse),$.set(r8.x,r8.y).multiplyScalar(-J/r8.z)}getViewSize(J,Q){return this.getViewBounds(J,uW,cW),Q.subVectors(cW,uW)}setViewOffset(J,Q,$,Z,W,K){if(this.aspect=J/Q,this.view===null)this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1};this.view.enabled=!0,this.view.fullWidth=J,this.view.fullHeight=Q,this.view.offsetX=$,this.view.offsetY=Z,this.view.width=W,this.view.height=K,this.updateProjectionMatrix()}clearViewOffset(){if(this.view!==null)this.view.enabled=!1;this.updateProjectionMatrix()}updateProjectionMatrix(){let J=this.near,Q=J*Math.tan(j7*0.5*this.fov)/this.zoom,$=2*Q,Z=this.aspect*$,W=-0.5*Z,K=this.view;if(this.view!==null&&this.view.enabled){let{fullWidth:H,fullHeight:Y}=K;W+=K.offsetX*Z/H,Q-=K.offsetY*$/Y,Z*=K.width/H,$*=K.height/Y}let X=this.filmOffset;if(X!==0)W+=J*X/this.getFilmWidth();this.projectionMatrix.makePerspective(W,W+Z,Q,Q-$,J,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(J){let Q=super.toJSON(J);if(Q.object.fov=this.fov,Q.object.zoom=this.zoom,Q.object.near=this.near,Q.object.far=this.far,Q.object.focus=this.focus,Q.object.aspect=this.aspect,this.view!==null)Q.object.view=Object.assign({},this.view);return Q.object.filmGauge=this.filmGauge,Q.object.filmOffset=this.filmOffset,Q}}class iK extends W6{constructor(){super(new wJ(50,1,0.5,500));this.isSpotLightShadow=!0,this.focus=1,this.aspect=1}updateMatrices(J){let Q=this.camera,$=V9*2*J.angle*this.focus,Z=this.mapSize.width/this.mapSize.height*this.aspect,W=J.distance||Q.far;if($!==Q.fov||Z!==Q.aspect||W!==Q.far)Q.fov=$,Q.aspect=Z,Q.far=W,Q.updateProjectionMatrix();super.updateMatrices(J)}copy(J){return super.copy(J),this.focus=J.focus,this.aspect=J.aspect,this}toJSON(){let J=super.toJSON();return J.focus=this.focus,J.aspect=this.aspect,J}}class zQ extends Z6{constructor(J,Q,$=0,Z=Math.PI/3,W=0,K=2){super(J,Q);this.isSpotLight=!0,this.type="SpotLight",this.position.copy(KJ.DEFAULT_UP),this.updateMatrix(),this.target=new KJ,this.distance=$,this.angle=Z,this.penumbra=W,this.decay=K,this.map=null,this.shadow=new iK}get power(){return this.intensity*Math.PI}set power(J){this.intensity=J/Math.PI}dispose(){super.dispose(),this.shadow.dispose()}copy(J,Q){return super.copy(J,Q),this.distance=J.distance,this.angle=J.angle,this.penumbra=J.penumbra,this.decay=J.decay,this.target=J.target.clone(),this.map=J.map,this.shadow=J.shadow.clone(),this}toJSON(J){let Q=super.toJSON(J);if(Q.object.distance=this.distance,Q.object.angle=this.angle,Q.object.decay=this.decay,Q.object.penumbra=this.penumbra,Q.object.target=this.target.uuid,this.map&&this.map.isTexture)Q.object.map=this.map.toJSON(J).uuid;return Q.object.shadow=this.shadow.toJSON(),Q}}class oK extends W6{constructor(){super(new wJ(90,1,0.5,500));this.isPointLightShadow=!0}}class _Q extends Z6{constructor(J,Q,$=0,Z=2){super(J,Q);this.isPointLight=!0,this.type="PointLight",this.distance=$,this.decay=Z,this.shadow=new oK}get power(){return this.intensity*4*Math.PI}set power(J){this.intensity=J/(4*Math.PI)}dispose(){super.dispose(),this.shadow.dispose()}copy(J,Q){return super.copy(J,Q),this.distance=J.distance,this.decay=J.decay,this.shadow=J.shadow.clone(),this}toJSON(J){let Q=super.toJSON(J);return Q.object.distance=this.distance,Q.object.decay=this.decay,Q.object.shadow=this.shadow.toJSON(),Q}}class U9 extends BQ{constructor(J=-1,Q=1,$=1,Z=-1,W=0.1,K=2000){super();this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=J,this.right=Q,this.top=$,this.bottom=Z,this.near=W,this.far=K,this.updateProjectionMatrix()}copy(J,Q){return super.copy(J,Q),this.left=J.left,this.right=J.right,this.top=J.top,this.bottom=J.bottom,this.near=J.near,this.far=J.far,this.zoom=J.zoom,this.view=J.view===null?null:Object.assign({},J.view),this}setViewOffset(J,Q,$,Z,W,K){if(this.view===null)this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1};this.view.enabled=!0,this.view.fullWidth=J,this.view.fullHeight=Q,this.view.offsetX=$,this.view.offsetY=Z,this.view.width=W,this.view.height=K,this.updateProjectionMatrix()}clearViewOffset(){if(this.view!==null)this.view.enabled=!1;this.updateProjectionMatrix()}updateProjectionMatrix(){let J=(this.right-this.left)/(2*this.zoom),Q=(this.top-this.bottom)/(2*this.zoom),$=(this.right+this.left)/2,Z=(this.top+this.bottom)/2,W=$-J,K=$+J,X=Z+Q,H=Z-Q;if(this.view!==null&&this.view.enabled){let Y=(this.right-this.left)/this.view.fullWidth/this.zoom,U=(this.top-this.bottom)/this.view.fullHeight/this.zoom;W+=Y*this.view.offsetX,K=W+Y*this.view.width,X-=U*this.view.offsetY,H=X-U*this.view.height}this.projectionMatrix.makeOrthographic(W,K,X,H,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(J){let Q=super.toJSON(J);if(Q.object.zoom=this.zoom,Q.object.left=this.left,Q.object.right=this.right,Q.object.top=this.top,Q.object.bottom=this.bottom,Q.object.near=this.near,Q.object.far=this.far,this.view!==null)Q.object.view=Object.assign({},this.view);return Q}}class aK extends W6{constructor(){super(new U9(-5,5,5,-5,0.5,500));this.isDirectionalLightShadow=!0}}class IQ extends Z6{constructor(J,Q){super(J,Q);this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(KJ.DEFAULT_UP),this.updateMatrix(),this.target=new KJ,this.shadow=new aK}dispose(){super.dispose(),this.shadow.dispose()}copy(J){return super.copy(J),this.target=J.target.clone(),this.shadow=J.shadow.clone(),this}toJSON(J){let Q=super.toJSON(J);return Q.object.shadow=this.shadow.toJSON(),Q.object.target=this.target.uuid,Q}}class G9{static extractUrlBase(J){let Q=J.lastIndexOf("/");if(Q===-1)return"./";return J.slice(0,Q+1)}static resolveURL(J,Q){if(typeof J!=="string"||J==="")return"";if(/^https?:\/\//i.test(Q)&&/^\//.test(J))Q=Q.replace(/(^https?:\/\/[^\/]+).*/i,"$1");if(/^(https?:)?\/\//i.test(J))return J;if(/^data:.*,.*$/i.test(J))return J;if(/^blob:.*$/i.test(J))return J;return Q+J}}var H$=new WeakMap;class CQ extends u8{constructor(J){super(J);if(this.isImageBitmapLoader=!0,typeof createImageBitmap==="undefined")C0("ImageBitmapLoader: createImageBitmap() not supported.");if(typeof fetch==="undefined")C0("ImageBitmapLoader: fetch() not supported.");this.options={premultiplyAlpha:"none"},this._abortController=new AbortController}setOptions(J){return this.options=J,this}load(J,Q,$,Z){if(J===void 0)J="";if(this.path!==void 0)J=this.path+J;J=this.manager.resolveURL(J);let W=this,K=B8.get(`image-bitmap:${J}`);if(K!==void 0){if(W.manager.itemStart(J),K.then){K.then((Y)=>{if(H$.has(K)===!0){if(Z)Z(H$.get(K));W.manager.itemError(J),W.manager.itemEnd(J)}else{if(Q)Q(Y);W.manager.itemEnd(J)}});return}setTimeout(function(){if(Q)Q(K);W.manager.itemEnd(J)},0);return}let X={};X.credentials=this.withCredentials||this.crossOrigin!=="anonymous"?"include":"same-origin",X.headers=this.requestHeader,X.priority=this.priority,X.cache=this.cache,X.signal=typeof AbortSignal.any==="function"?AbortSignal.any([this._abortController.signal,this.manager.abortController.signal]):this._abortController.signal;let H=fetch(J,X).then(function(Y){return Y.blob()}).then(function(Y){return createImageBitmap(Y,Object.assign({},W.options,{colorSpaceConversion:"none"}))}).then(function(Y){if(B8.add(`image-bitmap:${J}`,Y),Q)Q(Y);return W.manager.itemEnd(J),Y}).catch(function(Y){if(Z)Z(Y);H$.set(H,Y),B8.remove(`image-bitmap:${J}`),W.manager.itemError(J),W.manager.itemEnd(J)});B8.add(`image-bitmap:${J}`,H),W.manager.itemStart(J)}abort(){return this._abortController.abort(),this._abortController=new AbortController,this}}var o9=-90,a9=1;class K6 extends KJ{constructor(J,Q,$){super();this.type="CubeCamera",this.renderTarget=$,this.coordinateSystem=null,this.activeMipmapLevel=0;let Z=new wJ(o9,a9,J,Q);Z.layers=this.layers,this.add(Z);let W=new wJ(o9,a9,J,Q);W.layers=this.layers,this.add(W);let K=new wJ(o9,a9,J,Q);K.layers=this.layers,this.add(K);let X=new wJ(o9,a9,J,Q);X.layers=this.layers,this.add(X);let H=new wJ(o9,a9,J,Q);H.layers=this.layers,this.add(H);let Y=new wJ(o9,a9,J,Q);Y.layers=this.layers,this.add(Y)}updateCoordinateSystem(){let J=this.coordinateSystem,Q=this.children.concat(),[$,Z,W,K,X,H]=Q;for(let Y of Q)this.remove(Y);if(J===2000)$.up.set(0,1,0),$.lookAt(1,0,0),Z.up.set(0,1,0),Z.lookAt(-1,0,0),W.up.set(0,0,-1),W.lookAt(0,1,0),K.up.set(0,0,1),K.lookAt(0,-1,0),X.up.set(0,1,0),X.lookAt(0,0,1),H.up.set(0,1,0),H.lookAt(0,0,-1);else if(J===2001)$.up.set(0,-1,0),$.lookAt(-1,0,0),Z.up.set(0,-1,0),Z.lookAt(1,0,0),W.up.set(0,0,1),W.lookAt(0,1,0),K.up.set(0,0,-1),K.lookAt(0,-1,0),X.up.set(0,-1,0),X.lookAt(0,0,1),H.up.set(0,-1,0),H.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+J);for(let Y of Q)this.add(Y),Y.updateMatrixWorld()}update(J,Q){if(this.parent===null)this.updateMatrixWorld();let{renderTarget:$,activeMipmapLevel:Z}=this;if(this.coordinateSystem!==J.coordinateSystem)this.coordinateSystem=J.coordinateSystem,this.updateCoordinateSystem();let[W,K,X,H,Y,U]=this.children,G=J.getRenderTarget(),E=J.getActiveCubeFace(),N=J.getActiveMipmapLevel(),F=J.xr.enabled;J.xr.enabled=!1;let L=$.texture.mipmapsAutoUpdate;$.texture.mipmapsAutoUpdate=!1;let V=!1;if(J.isWebGLRenderer===!0)V=J.state.buffers.depth.getReversed();else V=J.reversedDepthBuffer;if(J.setRenderTarget($,0,Z),V&&J.autoClear===!1)J.clearDepth();if(J.render(Q,W),J.setRenderTarget($,1,Z),V&&J.autoClear===!1)J.clearDepth();if(J.render(Q,K),J.setRenderTarget($,2,Z),V&&J.autoClear===!1)J.clearDepth();if(J.render(Q,X),J.setRenderTarget($,3,Z),V&&J.autoClear===!1)J.clearDepth();if(J.render(Q,H),J.setRenderTarget($,4,Z),V&&J.autoClear===!1)J.clearDepth();if(J.render(Q,Y),$.texture.mipmapsAutoUpdate=L,J.setRenderTarget($,5,Z),V&&J.autoClear===!1)J.clearDepth();J.render(Q,U),J.setRenderTarget(G,E,N),J.xr.enabled=F,$.texture.needsPMREMUpdate=!0}}class kZ extends wJ{constructor(J=[]){super();this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=J,this.perCameraFrustumCulled=!1}}class F7{constructor(){this._previousTime=0,this._currentTime=0,this._startTime=performance.now(),this._delta=0,this._elapsed=0,this._timescale=1,this._document=null,this._pageVisibilityHandler=null}connect(J){if(this._document=J,J.hidden!==void 0)this._pageVisibilityHandler=gY.bind(this),J.addEventListener("visibilitychange",this._pageVisibilityHandler,!1)}disconnect(){if(this._pageVisibilityHandler!==null)this._document.removeEventListener("visibilitychange",this._pageVisibilityHandler),this._pageVisibilityHandler=null;this._document=null}getDelta(){return this._delta/1000}getElapsed(){return this._elapsed/1000}getTimescale(){return this._timescale}setTimescale(J){return this._timescale=J,this}reset(){return this._currentTime=performance.now()-this._startTime,this}dispose(){this.disconnect()}update(J){if(this._pageVisibilityHandler!==null&&this._document.hidden===!0)this._delta=0;else this._previousTime=this._currentTime,this._currentTime=(J!==void 0?J:performance.now())-this._startTime,this._delta=(this._currentTime-this._previousTime)*this._timescale,this._elapsed+=this._delta;return this}}function gY(){if(this._document.hidden===!1)this.reset()}var BZ="\\[\\]\\.:\\/",pY=new RegExp("["+BZ+"]","g"),zZ="[^"+BZ+"]",mY="[^"+BZ.replace("\\.","")+"]",lY=/((?:WC+[\/:])*)/.source.replace("WC",zZ),dY=/(WCOD+)?/.source.replace("WCOD",mY),uY=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",zZ),cY=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",zZ),nY=new RegExp("^"+lY+dY+uY+cY+"$"),sY=["material","materials","bones","map"];class rK{constructor(J,Q,$){let Z=$||o0.parseTrackName(Q);this._targetGroup=J,this._bindings=J.subscribe_(Q,Z)}getValue(J,Q){this.bind();let $=this._targetGroup.nCachedObjects_,Z=this._bindings[$];if(Z!==void 0)Z.getValue(J,Q)}setValue(J,Q){let $=this._bindings;for(let Z=this._targetGroup.nCachedObjects_,W=$.length;Z!==W;++Z)$[Z].setValue(J,Q)}bind(){let J=this._bindings;for(let Q=this._targetGroup.nCachedObjects_,$=J.length;Q!==$;++Q)J[Q].bind()}unbind(){let J=this._bindings;for(let Q=this._targetGroup.nCachedObjects_,$=J.length;Q!==$;++Q)J[Q].unbind()}}class o0{constructor(J,Q,$){this.path=Q,this.parsedPath=$||o0.parseTrackName(Q),this.node=o0.findNode(J,this.parsedPath.nodeName),this.rootNode=J,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(J,Q,$){if(!(J&&J.isAnimationObjectGroup))return new o0(J,Q,$);else return new o0.Composite(J,Q,$)}static sanitizeNodeName(J){return J.replace(/\s/g,"_").replace(pY,"")}static parseTrackName(J){let Q=nY.exec(J);if(Q===null)throw new Error("THREE.PropertyBinding: Cannot parse trackName: "+J);let $={nodeName:Q[2],objectName:Q[3],objectIndex:Q[4],propertyName:Q[5],propertyIndex:Q[6]},Z=$.nodeName&&$.nodeName.lastIndexOf(".");if(Z!==void 0&&Z!==-1){let W=$.nodeName.substring(Z+1);if(sY.indexOf(W)!==-1)$.nodeName=$.nodeName.substring(0,Z),$.objectName=W}if($.propertyName===null||$.propertyName.length===0)throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+J);return $}static findNode(J,Q){if(Q===void 0||Q===""||Q==="."||Q===-1||Q===J.name||Q===J.uuid)return J;if(J.skeleton){let $=J.skeleton.getBoneByName(Q);if($!==void 0)return $}if(J.children){let $=function(W){for(let K=0;K<W.length;K++){let X=W[K];if(X.name===Q||X.uuid===Q)return X;let H=$(X.children);if(H)return H}return null},Z=$(J.children);if(Z)return Z}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(J,Q){J[Q]=this.targetObject[this.propertyName]}_getValue_array(J,Q){let $=this.resolvedProperty;for(let Z=0,W=$.length;Z!==W;++Z)J[Q++]=$[Z]}_getValue_arrayElement(J,Q){J[Q]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(J,Q){this.resolvedProperty.toArray(J,Q)}_setValue_direct(J,Q){this.targetObject[this.propertyName]=J[Q]}_setValue_direct_setNeedsUpdate(J,Q){this.targetObject[this.propertyName]=J[Q],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(J,Q){this.targetObject[this.propertyName]=J[Q],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(J,Q){let $=this.resolvedProperty;for(let Z=0,W=$.length;Z!==W;++Z)$[Z]=J[Q++]}_setValue_array_setNeedsUpdate(J,Q){let $=this.resolvedProperty;for(let Z=0,W=$.length;Z!==W;++Z)$[Z]=J[Q++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(J,Q){let $=this.resolvedProperty;for(let Z=0,W=$.length;Z!==W;++Z)$[Z]=J[Q++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(J,Q){this.resolvedProperty[this.propertyIndex]=J[Q]}_setValue_arrayElement_setNeedsUpdate(J,Q){this.resolvedProperty[this.propertyIndex]=J[Q],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(J,Q){this.resolvedProperty[this.propertyIndex]=J[Q],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(J,Q){this.resolvedProperty.fromArray(J,Q)}_setValue_fromArray_setNeedsUpdate(J,Q){this.resolvedProperty.fromArray(J,Q),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(J,Q){this.resolvedProperty.fromArray(J,Q),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(J,Q){this.bind(),this.getValue(J,Q)}_setValue_unbound(J,Q){this.bind(),this.setValue(J,Q)}bind(){let J=this.node,Q=this.parsedPath,$=Q.objectName,Z=Q.propertyName,W=Q.propertyIndex;if(!J)J=o0.findNode(this.rootNode,Q.nodeName),this.node=J;if(this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!J){C0("PropertyBinding: No target node found for track: "+this.path+".");return}if($){let Y=Q.objectIndex;switch($){case"materials":if(!J.material){j0("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!J.material.materials){j0("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}J=J.material.materials;break;case"bones":if(!J.skeleton){j0("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}J=J.skeleton.bones;for(let U=0;U<J.length;U++)if(J[U].name===Y){Y=U;break}break;case"map":if("map"in J){J=J.map;break}if(!J.material){j0("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!J.material.map){j0("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}J=J.material.map;break;default:if(J[$]===void 0){j0("PropertyBinding: Can not bind to objectName of node undefined.",this);return}J=J[$]}if(Y!==void 0){if(J[Y]===void 0){j0("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,J);return}J=J[Y]}}let K=J[Z];if(K===void 0){let Y=Q.nodeName;j0("PropertyBinding: Trying to update property for track: "+Y+"."+Z+" but it wasn't found.",J);return}let X=this.Versioning.None;if(this.targetObject=J,J.isMaterial===!0)X=this.Versioning.NeedsUpdate;else if(J.isObject3D===!0)X=this.Versioning.MatrixWorldNeedsUpdate;let H=this.BindingType.Direct;if(W!==void 0){if(Z==="morphTargetInfluences"){if(!J.geometry){j0("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!J.geometry.morphAttributes){j0("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}if(J.morphTargetDictionary[W]!==void 0)W=J.morphTargetDictionary[W]}H=this.BindingType.ArrayElement,this.resolvedProperty=K,this.propertyIndex=W}else if(K.fromArray!==void 0&&K.toArray!==void 0)H=this.BindingType.HasFromToArray,this.resolvedProperty=K;else if(Array.isArray(K))H=this.BindingType.EntireArray,this.resolvedProperty=K;else this.propertyName=Z;this.getValue=this.GetterByBindingType[H],this.setValue=this.SetterByBindingTypeAndVersioning[H][X]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}}o0.Composite=rK;o0.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};o0.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};o0.prototype.GetterByBindingType=[o0.prototype._getValue_direct,o0.prototype._getValue_array,o0.prototype._getValue_arrayElement,o0.prototype._getValue_toArray];o0.prototype.SetterByBindingTypeAndVersioning=[[o0.prototype._setValue_direct,o0.prototype._setValue_direct_setNeedsUpdate,o0.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[o0.prototype._setValue_array,o0.prototype._setValue_array_setNeedsUpdate,o0.prototype._setValue_array_setMatrixWorldNeedsUpdate],[o0.prototype._setValue_arrayElement,o0.prototype._setValue_arrayElement_setNeedsUpdate,o0.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[o0.prototype._setValue_fromArray,o0.prototype._setValue_fromArray_setNeedsUpdate,o0.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var tN=new Float32Array(1);class tK{static{this.prototype.isMatrix2=!0}constructor(J,Q,$,Z){if(this.elements=[1,0,0,1],J!==void 0)this.set(J,Q,$,Z)}identity(){return this.set(1,0,0,1),this}fromArray(J,Q=0){for(let $=0;$<4;$++)this.elements[$]=J[$+Q];return this}set(J,Q,$,Z){let W=this.elements;return W[0]=J,W[2]=Q,W[1]=$,W[3]=Z,this}}function _Z(J,Q,$,Z){let W=iY(Z);switch($){case 1021:return J*Q;case 1028:return J*Q/W.components*W.byteLength;case 1029:return J*Q/W.components*W.byteLength;case 1030:return J*Q*2/W.components*W.byteLength;case 1031:return J*Q*2/W.components*W.byteLength;case 1022:return J*Q*3/W.components*W.byteLength;case 1023:return J*Q*4/W.components*W.byteLength;case 1033:return J*Q*4/W.components*W.byteLength;case 33776:case 33777:return Math.floor((J+3)/4)*Math.floor((Q+3)/4)*8;case 33778:case 33779:return Math.floor((J+3)/4)*Math.floor((Q+3)/4)*16;case 35841:case 35843:return Math.max(J,16)*Math.max(Q,8)/4;case 35840:case 35842:return Math.max(J,8)*Math.max(Q,8)/2;case 36196:case 37492:case 37488:case 37489:return Math.floor((J+3)/4)*Math.floor((Q+3)/4)*8;case 37496:case 37490:case 37491:return Math.floor((J+3)/4)*Math.floor((Q+3)/4)*16;case 37808:return Math.floor((J+3)/4)*Math.floor((Q+3)/4)*16;case 37809:return Math.floor((J+4)/5)*Math.floor((Q+3)/4)*16;case 37810:return Math.floor((J+4)/5)*Math.floor((Q+4)/5)*16;case 37811:return Math.floor((J+5)/6)*Math.floor((Q+4)/5)*16;case 37812:return Math.floor((J+5)/6)*Math.floor((Q+5)/6)*16;case 37813:return Math.floor((J+7)/8)*Math.floor((Q+4)/5)*16;case 37814:return Math.floor((J+7)/8)*Math.floor((Q+5)/6)*16;case 37815:return Math.floor((J+7)/8)*Math.floor((Q+7)/8)*16;case 37816:return Math.floor((J+9)/10)*Math.floor((Q+4)/5)*16;case 37817:return Math.floor((J+9)/10)*Math.floor((Q+5)/6)*16;case 37818:return Math.floor((J+9)/10)*Math.floor((Q+7)/8)*16;case 37819:return Math.floor((J+9)/10)*Math.floor((Q+9)/10)*16;case 37820:return Math.floor((J+11)/12)*Math.floor((Q+9)/10)*16;case 37821:return Math.floor((J+11)/12)*Math.floor((Q+11)/12)*16;case 36492:case 36494:case 36495:return Math.ceil(J/4)*Math.ceil(Q/4)*16;case 36283:case 36284:return Math.ceil(J/4)*Math.ceil(Q/4)*8;case 36285:case 36286:return Math.ceil(J/4)*Math.ceil(Q/4)*16}throw new Error(`Unable to determine texture byte length for ${$} format.`)}function iY(J){switch(J){case 1009:case 1010:return{byteLength:1,components:1};case 1012:case 1011:case 1016:return{byteLength:2,components:1};case 1017:case 1018:return{byteLength:2,components:4};case 1014:case 1013:case 1015:return{byteLength:4,components:1};case 35902:case 35899:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${J}.`)}if(typeof __THREE_DEVTOOLS__!=="undefined")__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"187"}}));if(typeof window!=="undefined")if(window.__THREE__)C0("WARNING: Multiple instances of Three.js being imported.");else window.__THREE__="187";function VX(){let J=null,Q=!1,$=null,Z=null;function W(K,X){Z=J.requestAnimationFrame(W),$(K,X)}return{start:function(){if(Q===!0)return;if($===null)return;if(J===null)return;Z=J.requestAnimationFrame(W),Q=!0},stop:function(){if(J!==null)J.cancelAnimationFrame(Z);Q=!1},setAnimationLoop:function(K){$=K},setContext:function(K){J=K}}}function oY(J){let Q=new WeakMap;function $(H,Y){let{array:U,usage:G}=H,E=U.byteLength,N=J.createBuffer();J.bindBuffer(Y,N),J.bufferData(Y,U,G),H.onUploadCallback();let F;if(U instanceof Float32Array)F=J.FLOAT;else if(typeof Float16Array!=="undefined"&&U instanceof Float16Array)F=J.HALF_FLOAT;else if(U instanceof Uint16Array)if(H.isFloat16BufferAttribute)F=J.HALF_FLOAT;else F=J.UNSIGNED_SHORT;else if(U instanceof Int16Array)F=J.SHORT;else if(U instanceof Uint32Array)F=J.UNSIGNED_INT;else if(U instanceof Int32Array)F=J.INT;else if(U instanceof Int8Array)F=J.BYTE;else if(U instanceof Uint8Array)F=J.UNSIGNED_BYTE;else if(U instanceof Uint8ClampedArray)F=J.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+U);return{buffer:N,type:F,bytesPerElement:U.BYTES_PER_ELEMENT,version:H.version,size:E}}function Z(H,Y,U){let{array:G,updateRanges:E}=Y;if(J.bindBuffer(U,H),E.length===0)J.bufferSubData(U,0,G);else{E.sort((F,L)=>F.start-L.start);let N=0;for(let F=1;F<E.length;F++){let L=E[N],V=E[F];if(V.start<=L.start+L.count+1)L.count=Math.max(L.count,V.start+V.count-L.start);else++N,E[N]=V}E.length=N+1;for(let F=0,L=E.length;F<L;F++){let V=E[F];J.bufferSubData(U,V.start*G.BYTES_PER_ELEMENT,G,V.start,V.count)}Y.clearUpdateRanges()}Y.onUploadCallback()}function W(H){if(H.isInterleavedBufferAttribute)H=H.data;return Q.get(H)}function K(H){if(H.isInterleavedBufferAttribute)H=H.data;let Y=Q.get(H);if(Y)J.deleteBuffer(Y.buffer),Q.delete(H)}function X(H,Y){if(H.isInterleavedBufferAttribute)H=H.data;if(H.isGLBufferAttribute){let G=Q.get(H);if(!G||G.version<H.version)Q.set(H,{buffer:H.buffer,type:H.type,bytesPerElement:H.elementSize,version:H.version});return}let U=Q.get(H);if(U===void 0)Q.set(H,$(H,Y));else if(U.version<H.version){if(U.size!==H.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");Z(U.buffer,H,Y),U.version=H.version}}return{get:W,remove:K,update:X}}var aY=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,rY=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,tY=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,eY=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,JU=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,QU=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,$U=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,ZU=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,WU=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,KU=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,XU=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,HU=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,YU=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,UU=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,GU=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,EU=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,NU=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,qU=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,FU=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,OU=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,RU=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,LU=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,DU=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,MU=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,VU=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,kU=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,BU=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,zU=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,_U=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,IU="gl_FragColor = linearToOutputTexel( gl_FragColor );",CU=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,wU=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,PU=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,AU=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,TU=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,SU=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,jU=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,vU=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,yU=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,hU=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,fU=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,bU=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,xU=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,gU=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,pU=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif
#include <lightprobes_pars_fragment>`,mU=`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureLod( envMap, envMapRotation * retroVec, roughnessToMip( roughness ) );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_PMREM
					vec3 bentNormal = cross( bitangent, viewDir );
					bentNormal = normalize( cross( bentNormal, bitangent ) );
					bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
					return getIBLRetroRadiance( viewDir, bentNormal, roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,lU=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,dU=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,uU=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,cU=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,nU=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.045 );
material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef USE_DIFFUSE_ROUGHNESS
	float diffuseRoughnessFactor = diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		diffuseRoughnessFactor *= texture2D( diffuseRoughnessMap, vDiffuseRoughnessMapUv ).r;
	#endif
	material.diffuseRoughness = saturate( diffuseRoughnessFactor );
#endif
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.045 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,sU=`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float diffuseRoughness;
	#endif
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
#ifdef USE_DIFFUSE_ROUGHNESS
	const float EON_EPSILON = 1e-7;
	float FON_DirectionalAlbedo( const in float mu, const in float roughness, const in float A ) {
		float muComp = 1.0 - mu;
		float gOverPi = muComp * ( 0.0571085289 + muComp * ( 0.491881867 + muComp * ( - 0.332181442 + muComp * 0.0714429953 ) ) );
		return A * ( 1.0 + roughness * gOverPi );
	}
	vec3 BRDF_EON( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 diffuseColor, const in float roughness ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return BRDF_Lambert( rho );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float s = dot( lightDir, viewDir ) - dotNL * dotNV;
		float sOverT = ( s > 0.0 ) ? s / max( max( dotNL, dotNV ), EON_EPSILON ) : s;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		vec3 singleScatter = rho * RECIPROCAL_PI * A * ( 1.0 + roughness * sOverT );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		float albedoV = FON_DirectionalAlbedo( dotNV, roughness, A );
		float albedoL = FON_DirectionalAlbedo( dotNL, roughness, A );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		vec3 multiScatter = rhoMultiScatter * RECIPROCAL_PI
			* max( EON_EPSILON, 1.0 - albedoV )
			* max( EON_EPSILON, 1.0 - albedoL )
			/ max( EON_EPSILON, 1.0 - averageAlbedo );
		return singleScatter + multiScatter;
	}
	vec3 EON_DirectionalAlbedo( const in vec3 diffuseColor, const in float roughness, const in float dotNV ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return rho;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		float directionalAlbedo = FON_DirectionalAlbedo( dotNV, roughness, A );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		return rho * directionalAlbedo + rhoMultiScatter * ( 1.0 - directionalAlbedo );
	}
#endif
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = max( material.clearcoatRoughness, 0.045 );
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = max( material.roughness, 0.045 );
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float alphaT = max( material.alphaT, alpha );
		float V = V_GGX_SmithCorrelated_Anisotropic( alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = texture2D( dfgLUT, vec2( roughness, dotNV ) ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = texture2D( ltc_1, uvClearcoat );
			vec4 t2Clearcoat = texture2D( ltc_2, uvClearcoat );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		vec3 diffuseBRDF = BRDF_EON( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor, material.diffuseRoughness ) * ( 1.0 - material.metalness );
	#else
		vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
	#endif
	reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuseAlbedo = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness );
		vec3 diffuse = irradiance * RECIPROCAL_PI * diffuseAlbedo * ( 1.0 - singleScattering - multiScattering );
	#else
		vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#endif
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness ) * RECIPROCAL_PI;
 	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 totalScatteringDielectric = singleScatteringDielectric + multiScatteringDielectric;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuse = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness ) * ( 1.0 - totalScatteringDielectric );
	#else
		vec3 diffuse = material.diffuseContribution * ( 1.0 - totalScatteringDielectric );
	#endif
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	vec3 indirectSpecular = radiance * singleScattering;
	indirectSpecular += multiScattering * cosineWeightedIrradiance;
	vec3 indirectDiffuse = diffuse * cosineWeightedIrradiance;
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
		indirectDiffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
	reflectedLight.indirectDiffuse += indirectDiffuse;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,iU=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = texture2D( dfgLUT, vec2( material.roughness, dotNVms ) ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_LIGHT_PROBE_GRIDS > 0
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,oU=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			iblIrradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,aU=`#if defined( RE_IndirectDiffuse )
	#if defined( LAMBERT ) || defined( PHONG )
		irradiance += iblIrradiance;
	#endif
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,rU=`#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
bool isInsideLightProbeGrid( vec3 worldPos, vec3 worldNormal, vec3 probesMin, vec3 probesMax, vec3 probesResolution ) {
	vec3 spacing = ( probesMax - probesMin ) / probesResolution;
	vec3 samplePos = worldPos + worldNormal * spacing * 0.5;
	vec3 margin = spacing * 0.01;
	return all( greaterThanEqual( samplePos, probesMin - margin ) ) && all( lessThanEqual( samplePos, probesMax + margin ) );
}
vec3 getLightProbeGridIrradiance( highp sampler3D probesSH, vec3 probesMin, vec3 probesMax, vec3 probesResolution, vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 probeSpacing = gridRange / res;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.5 / res, 1.0 - 0.5 / res );
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = texture( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ) );
	vec4 s1 = texture( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ) );
	vec4 s2 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s3 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s4 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s5 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s6 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ) );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,tU=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,eU=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,JG=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,QG=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,$G=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,ZG=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,WG=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,KG=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,XG=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,HG=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,YG=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,UG=`#if defined( USE_MORPHCOLORS )
	#if defined( USE_COLOR_ALPHA )
		vColor *= morphTargetBaseInfluence;
	#elif defined( USE_COLOR )
		vColor.rgb *= morphTargetBaseInfluence;
	#endif
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor.rgb += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,GG=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,EG=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,NG=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,qG=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,FG=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,OG=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,RG=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,LG=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,DG=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,MG=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,VG=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,kG=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,BG=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,zG=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,_G=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,IG=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,CG=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,wG=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,PG=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,AG=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,TG=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,SG=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 radius = shadowRadius * texelSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = texture2D( shadowMap, shadowCoord.xy ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = texture2D( shadowMap, shadowCoord.xy ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float lightDistance = length( lightToPosition );
			float depthRange = shadowCameraFar - shadowCameraNear;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float depthA = - shadowCameraNear / depthRange - shadowBias;
				float depthB = shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#else
				float depthA = shadowCameraFar / depthRange + shadowBias;
				float depthB = - shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			shadow = 0.0;
			for ( int i = 0; i < 5; i ++ ) {
				vec2 offset = vogelDiskSample( i, 5, phi );
				vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize;
				vec3 absDirection = abs( direction );
				float dp = depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z );
				shadow += texture( shadowMap, vec4( direction, dp ) );
			}
			shadow *= 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureCube( shadowMap, bd3D ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,jG=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,vG=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,yG=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,hG=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,fG=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,bG=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,xG=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,gG=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,pG=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,mG=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,lG=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,dG=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,uG=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,cG=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,nG=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	uniform mat3 diffuseRoughnessMapTransform;
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,sG=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	vDiffuseRoughnessMapUv = ( diffuseRoughnessMapTransform * vec3( DIFFUSE_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,iG=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,oG=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,aG=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,rG=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,tG=`uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <envmap_common_pars_fragment>
void main() {
	#ifdef ENVMAP_TYPE_PMREM
		vec4 texColor = textureLod( envMap, backgroundRotation * vWorldDirection, roughnessToMip( backgroundBlurriness ) );
	#else
		vec4 texColor = textureCube( envMap, backgroundRotation * vWorldDirection );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,eG=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,J5=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Q5=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,$5=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,Z5=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,W5=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,K5=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,X5=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,H5=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Y5=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,U5=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,G5=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,E5=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,N5=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,q5=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,F5=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,O5=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,R5=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,L5=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,D5=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,M5=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,V5=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DIFFUSE_ROUGHNESS
	uniform float diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		uniform sampler2D diffuseRoughnessMap;
	#endif
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,k5=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,B5=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,z5=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,_5=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,I5=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,C5=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,w5=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,P5=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,p0={alphahash_fragment:aY,alphahash_pars_fragment:rY,alphamap_fragment:tY,alphamap_pars_fragment:eY,alphatest_fragment:JU,alphatest_pars_fragment:QU,aomap_fragment:$U,aomap_pars_fragment:ZU,batching_pars_vertex:WU,batching_vertex:KU,begin_vertex:XU,beginnormal_vertex:HU,bsdfs:YU,iridescence_fragment:UU,bumpmap_pars_fragment:GU,clipping_planes_fragment:EU,clipping_planes_pars_fragment:NU,clipping_planes_pars_vertex:qU,clipping_planes_vertex:FU,color_fragment:OU,color_pars_fragment:RU,color_pars_vertex:LU,color_vertex:DU,common:MU,defaultnormal_vertex:VU,displacementmap_pars_vertex:kU,displacementmap_vertex:BU,emissivemap_fragment:zU,emissivemap_pars_fragment:_U,colorspace_fragment:IU,colorspace_pars_fragment:CU,envmap_fragment:wU,envmap_common_pars_fragment:PU,envmap_pars_fragment:AU,envmap_pars_vertex:TU,envmap_physical_pars_fragment:mU,envmap_vertex:SU,fog_vertex:jU,fog_pars_vertex:vU,fog_fragment:yU,fog_pars_fragment:hU,gradientmap_pars_fragment:fU,lightmap_pars_fragment:bU,lights_lambert_fragment:xU,lights_lambert_pars_fragment:gU,lights_pars_begin:pU,lights_toon_fragment:lU,lights_toon_pars_fragment:dU,lights_phong_fragment:uU,lights_phong_pars_fragment:cU,lights_physical_fragment:nU,lights_physical_pars_fragment:sU,lights_fragment_begin:iU,lights_fragment_maps:oU,lights_fragment_end:aU,lightprobes_pars_fragment:rU,logdepthbuf_fragment:tU,logdepthbuf_pars_fragment:eU,logdepthbuf_pars_vertex:JG,logdepthbuf_vertex:QG,map_fragment:$G,map_pars_fragment:ZG,map_particle_fragment:WG,map_particle_pars_fragment:KG,metalnessmap_fragment:XG,metalnessmap_pars_fragment:HG,morphinstance_vertex:YG,morphcolor_vertex:UG,morphnormal_vertex:GG,morphtarget_pars_vertex:EG,morphtarget_vertex:NG,normal_fragment_begin:qG,normal_fragment_maps:FG,normal_pars_fragment:OG,normal_pars_vertex:RG,normal_vertex:LG,normalmap_pars_fragment:DG,clearcoat_normal_fragment_begin:MG,clearcoat_normal_fragment_maps:VG,clearcoat_pars_fragment:kG,iridescence_pars_fragment:BG,opaque_fragment:zG,packing:_G,premultiplied_alpha_fragment:IG,project_vertex:CG,dithering_fragment:wG,dithering_pars_fragment:PG,roughnessmap_fragment:AG,roughnessmap_pars_fragment:TG,shadowmap_pars_fragment:SG,shadowmap_pars_vertex:jG,shadowmap_vertex:vG,shadowmask_pars_fragment:yG,skinbase_vertex:hG,skinning_pars_vertex:fG,skinning_vertex:bG,skinnormal_vertex:xG,specularmap_fragment:gG,specularmap_pars_fragment:pG,tonemapping_fragment:mG,tonemapping_pars_fragment:lG,transmission_fragment:dG,transmission_pars_fragment:uG,uv_pars_fragment:cG,uv_pars_vertex:nG,uv_vertex:sG,worldpos_vertex:iG,background_vert:oG,background_frag:aG,backgroundCube_vert:rG,backgroundCube_frag:tG,cube_vert:eG,cube_frag:J5,depth_vert:Q5,depth_frag:$5,distance_vert:Z5,distance_frag:W5,equirect_vert:K5,equirect_frag:X5,linedashed_vert:H5,linedashed_frag:Y5,meshbasic_vert:U5,meshbasic_frag:G5,meshlambert_vert:E5,meshlambert_frag:N5,meshmatcap_vert:q5,meshmatcap_frag:F5,meshnormal_vert:O5,meshnormal_frag:R5,meshphong_vert:L5,meshphong_frag:D5,meshphysical_vert:M5,meshphysical_frag:V5,meshtoon_vert:k5,meshtoon_frag:B5,points_vert:z5,points_frag:_5,shadow_vert:I5,shadow_frag:C5,sprite_vert:w5,sprite_frag:P5},N0={common:{diffuse:{value:new R0(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new y0},alphaMap:{value:null},alphaMapTransform:{value:new y0},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new y0}},envmap:{envMap:{value:null},envMapRotation:{value:new y0},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:0.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new y0}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new y0}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new y0},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new y0},normalScale:{value:new L0(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new y0},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new y0}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new y0}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new y0}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:0.00025},fogNear:{value:1},fogFar:{value:2000},fogColor:{value:new R0(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]}},points:{diffuse:{value:new R0(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new y0},alphaTest:{value:0},uvTransform:{value:new y0}},sprite:{diffuse:{value:new R0(16777215)},opacity:{value:1},center:{value:new L0(0.5,0.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new y0},alphaMap:{value:null},alphaMapTransform:{value:new y0},alphaTest:{value:0}}},I8={basic:{uniforms:bJ([N0.common,N0.specularmap,N0.envmap,N0.aomap,N0.lightmap,N0.fog]),vertexShader:p0.meshbasic_vert,fragmentShader:p0.meshbasic_frag},lambert:{uniforms:bJ([N0.common,N0.specularmap,N0.envmap,N0.aomap,N0.lightmap,N0.emissivemap,N0.bumpmap,N0.normalmap,N0.displacementmap,N0.fog,N0.lights,{emissive:{value:new R0(0)},envMapIntensity:{value:1}}]),vertexShader:p0.meshlambert_vert,fragmentShader:p0.meshlambert_frag},phong:{uniforms:bJ([N0.common,N0.specularmap,N0.envmap,N0.aomap,N0.lightmap,N0.emissivemap,N0.bumpmap,N0.normalmap,N0.displacementmap,N0.fog,N0.lights,{emissive:{value:new R0(0)},specular:{value:new R0(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:p0.meshphong_vert,fragmentShader:p0.meshphong_frag},standard:{uniforms:bJ([N0.common,N0.envmap,N0.aomap,N0.lightmap,N0.emissivemap,N0.bumpmap,N0.normalmap,N0.displacementmap,N0.roughnessmap,N0.metalnessmap,N0.fog,N0.lights,{emissive:{value:new R0(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:p0.meshphysical_vert,fragmentShader:p0.meshphysical_frag},toon:{uniforms:bJ([N0.common,N0.aomap,N0.lightmap,N0.emissivemap,N0.bumpmap,N0.normalmap,N0.displacementmap,N0.gradientmap,N0.fog,N0.lights,{emissive:{value:new R0(0)}}]),vertexShader:p0.meshtoon_vert,fragmentShader:p0.meshtoon_frag},matcap:{uniforms:bJ([N0.common,N0.bumpmap,N0.normalmap,N0.displacementmap,N0.fog,{matcap:{value:null}}]),vertexShader:p0.meshmatcap_vert,fragmentShader:p0.meshmatcap_frag},points:{uniforms:bJ([N0.points,N0.fog]),vertexShader:p0.points_vert,fragmentShader:p0.points_frag},dashed:{uniforms:bJ([N0.common,N0.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:p0.linedashed_vert,fragmentShader:p0.linedashed_frag},depth:{uniforms:bJ([N0.common,N0.displacementmap]),vertexShader:p0.depth_vert,fragmentShader:p0.depth_frag},normal:{uniforms:bJ([N0.common,N0.bumpmap,N0.normalmap,N0.displacementmap,{opacity:{value:1}}]),vertexShader:p0.meshnormal_vert,fragmentShader:p0.meshnormal_frag},sprite:{uniforms:bJ([N0.sprite,N0.fog]),vertexShader:p0.sprite_vert,fragmentShader:p0.sprite_frag},background:{uniforms:{uvTransform:{value:new y0},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:p0.background_vert,fragmentShader:p0.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new y0}},vertexShader:p0.backgroundCube_vert,fragmentShader:p0.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:p0.cube_vert,fragmentShader:p0.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:p0.equirect_vert,fragmentShader:p0.equirect_frag},distance:{uniforms:bJ([N0.common,N0.displacementmap,{referencePosition:{value:new v},nearDistance:{value:1},farDistance:{value:1000}}]),vertexShader:p0.distance_vert,fragmentShader:p0.distance_frag},shadow:{uniforms:bJ([N0.lights,N0.fog,{color:{value:new R0(0)},opacity:{value:1}}]),vertexShader:p0.shadow_vert,fragmentShader:p0.shadow_frag}};I8.physical={uniforms:bJ([I8.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new y0},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new y0},clearcoatNormalScale:{value:new L0(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new y0},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new y0},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new y0},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new y0},sheen:{value:0},sheenColor:{value:new R0(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new y0},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new y0},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new y0},transmissionSamplerSize:{value:new L0},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new y0},attenuationDistance:{value:0},attenuationColor:{value:new R0(0)},specularColor:{value:new R0(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new y0},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new y0},anisotropyVector:{value:new L0},anisotropyMap:{value:null},anisotropyMapTransform:{value:new y0}}]),vertexShader:p0.meshphysical_vert,fragmentShader:p0.meshphysical_frag};var wQ={r:0,b:0,g:0},A5=new v0,kX=new y0;kX.set(-1,0,0,0,1,0,0,0,1);function T5(J,Q,$,Z,W,K){let X=new R0(0),H=W===!0?0:1,Y,U,G=null,E=0,N=null;function F(z){let _=z.isScene===!0?z.background:null;if(_&&_.isTexture){let k=z.backgroundBlurriness>0;_=Q.get(_,k)}return _}function L(z){let _=!1,k=F(z);if(k===null)q(X,H);else if(k&&k.isColor)q(k,1),_=!0;let C=J.xr.getEnvironmentBlendMode();if(C==="additive")$.buffers.color.setClear(0,0,0,1,K);else if(C==="alpha-blend")$.buffers.color.setClear(0,0,0,0,K);if(J.autoClear||_)$.buffers.depth.setTest(!0),$.buffers.depth.setMask(!0),$.buffers.color.setMask(!0),J.clear(J.autoClearColor,J.autoClearDepth,J.autoClearStencil)}function V(z,_){let k=F(_);if(k&&k.isCubeTexture){if(U===void 0)U=new r0(new E7(1,1,1),new NJ({name:"BackgroundCubeMaterial",uniforms:P9(I8.backgroundCube.uniforms),vertexShader:I8.backgroundCube.vertexShader,fragmentShader:I8.backgroundCube.fragmentShader,side:cJ,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),U.geometry.deleteAttribute("normal"),U.geometry.deleteAttribute("uv"),U.onBeforeRender=function(C,w,R){this.matrixWorld.copyPosition(R.matrixWorld)},Object.defineProperty(U.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),Z.update(U);if(U.material.uniforms.envMap.value=k,U.material.uniforms.backgroundBlurriness.value=_.backgroundBlurriness,U.material.uniforms.backgroundIntensity.value=_.backgroundIntensity,U.material.uniforms.backgroundRotation.value.setFromMatrix4(A5.makeRotationFromEuler(_.backgroundRotation)).transpose(),k.isRenderTargetTexture===!1)U.material.uniforms.backgroundRotation.value.premultiply(kX);if(U.material.toneMapped=g0.getTransfer(k.colorSpace)!==e0,G!==k||E!==k.version||N!==J.toneMapping)U.material.needsUpdate=!0,G=k,E=k.version,N=J.toneMapping;U.layers.enableAll(),z.unshift(U,U.geometry,U.material,0,0,null)}else if(k&&k.isTexture){if(Y===void 0)Y=new r0(new H8(2,2),new NJ({name:"BackgroundMaterial",uniforms:P9(I8.background.uniforms),vertexShader:I8.background.vertexShader,fragmentShader:I8.background.fragmentShader,side:Q9,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),Y.geometry.deleteAttribute("normal"),Object.defineProperty(Y.material,"map",{get:function(){return this.uniforms.t2D.value}}),Z.update(Y);if(Y.material.uniforms.t2D.value=k,Y.material.uniforms.backgroundIntensity.value=_.backgroundIntensity,Y.material.toneMapped=g0.getTransfer(k.colorSpace)!==e0,k.matrixAutoUpdate===!0)k.updateMatrix();if(Y.material.uniforms.uvTransform.value.copy(k.matrix),G!==k||E!==k.version||N!==J.toneMapping)Y.material.needsUpdate=!0,G=k,E=k.version,N=J.toneMapping;Y.layers.enableAll(),z.unshift(Y,Y.geometry,Y.material,0,0,null)}}function q(z,_){z.getRGB(wQ,EZ(J)),$.buffers.color.setClear(wQ.r,wQ.g,wQ.b,_,K)}function O(){if(U!==void 0)U.geometry.dispose(),U.material.dispose(),U=void 0;if(Y!==void 0)Y.geometry.dispose(),Y.material.dispose(),Y=void 0}return{getClearColor:function(){return X},setClearColor:function(z,_=1){X.set(z),H=_,q(X,H)},getClearAlpha:function(){return H},setClearAlpha:function(z){H=z,q(X,H)},render:L,addToRenderList:V,dispose:O}}function S5(J,Q){let $=J.getParameter(J.MAX_VERTEX_ATTRIBS),Z={},W=N(null),K=W,X=!1;function H(A,g,i,P,c){let a=!1,x=E(A,P,i,g);if(K!==x)K=x,U(K.object);if(a=F(A,P,i,c),a)L(A,P,i,c);if(c!==null)Q.update(c,J.ELEMENT_ARRAY_BUFFER);if(a||X){if(X=!1,k(A,g,i,P),c!==null)J.bindBuffer(J.ELEMENT_ARRAY_BUFFER,Q.get(c).buffer)}}function Y(){return J.createVertexArray()}function U(A){return J.bindVertexArray(A)}function G(A){return J.deleteVertexArray(A)}function E(A,g,i,P){let c=P.wireframe===!0,a=Z[g.id];if(a===void 0)a={},Z[g.id]=a;let x=A.isInstancedMesh===!0?A.id:0,K0=a[x];if(K0===void 0)K0={},a[x]=K0;let u=K0[i.id];if(u===void 0)u={},K0[i.id]=u;let t=u[c];if(t===void 0)t=N(Y()),u[c]=t;return t}function N(A){let g=[],i=[],P=[];for(let c=0;c<$;c++)g[c]=0,i[c]=0,P[c]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:g,enabledAttributes:i,attributeDivisors:P,object:A,attributes:{},index:null}}function F(A,g,i,P){let c=K.attributes,a=g.attributes,x=0,K0=i.getAttributes();for(let u in K0)if(K0[u].location>=0){let $0=c[u],z0=a[u];if(z0===void 0){if(u==="instanceMatrix"&&A.instanceMatrix)z0=A.instanceMatrix;if(u==="instanceColor"&&A.instanceColor)z0=A.instanceColor}if($0===void 0)return!0;if($0.attribute!==z0)return!0;if(z0&&$0.data!==z0.data)return!0;x++}if(K.attributesNum!==x)return!0;if(K.index!==P)return!0;return!1}function L(A,g,i,P){let c={},a=g.attributes,x=0,K0=i.getAttributes();for(let u in K0)if(K0[u].location>=0){let $0=a[u];if($0===void 0){if(u==="instanceMatrix"&&A.instanceMatrix)$0=A.instanceMatrix;if(u==="instanceColor"&&A.instanceColor)$0=A.instanceColor}let z0={};if(z0.attribute=$0,$0&&$0.data)z0.data=$0.data;c[u]=z0,x++}K.attributes=c,K.attributesNum=x,K.index=P}function V(){let A=K.newAttributes;for(let g=0,i=A.length;g<i;g++)A[g]=0}function q(A){O(A,0)}function O(A,g){let{newAttributes:i,enabledAttributes:P,attributeDivisors:c}=K;if(i[A]=1,P[A]===0)J.enableVertexAttribArray(A),P[A]=1;if(c[A]!==g)J.vertexAttribDivisor(A,g),c[A]=g}function z(){let{newAttributes:A,enabledAttributes:g}=K;for(let i=0,P=g.length;i<P;i++)if(g[i]!==A[i])J.disableVertexAttribArray(i),g[i]=0}function _(A,g,i,P,c,a,x){if(x===!0)J.vertexAttribIPointer(A,g,i,c,a);else J.vertexAttribPointer(A,g,i,P,c,a)}function k(A,g,i,P){V();let c=P.attributes,a=i.getAttributes(),x=g.defaultAttributeValues;for(let K0 in a){let u=a[K0];if(u.location>=0){let t=c[K0];if(t===void 0){if(K0==="instanceMatrix"&&A.instanceMatrix)t=A.instanceMatrix;if(K0==="instanceColor"&&A.instanceColor)t=A.instanceColor}if(t!==void 0){let{normalized:$0,itemSize:z0}=t,o=Q.get(t);if(o===void 0)continue;let{buffer:Q0,type:k0,bytesPerElement:A0}=o,T0=k0===J.INT||k0===J.UNSIGNED_INT||t.gpuType===q$;if(t.isInterleavedBufferAttribute){let B0=t.data,t0=B0.isInterleavedBuffer===!0?B0.stride:B0.itemSize,l0=t.offset;if(B0.isInstancedInterleavedBuffer||B0.isInstancedBufferAttribute){for(let b0=0;b0<u.locationSize;b0++)O(u.location+b0,B0.meshPerAttribute);if(A.isInstancedMesh!==!0&&P._maxInstanceCount===void 0)P._maxInstanceCount=B0.meshPerAttribute*B0.count}else for(let b0=0;b0<u.locationSize;b0++)q(u.location+b0);J.bindBuffer(J.ARRAY_BUFFER,Q0);for(let b0=0;b0<u.locationSize;b0++)_(u.location+b0,z0/u.locationSize,k0,$0,t0*A0,(l0+z0/u.locationSize*b0)*A0,T0)}else{if(t.isInstancedBufferAttribute){for(let B0=0;B0<u.locationSize;B0++)O(u.location+B0,t.meshPerAttribute);if(A.isInstancedMesh!==!0&&P._maxInstanceCount===void 0)P._maxInstanceCount=t.meshPerAttribute*t.count}else for(let B0=0;B0<u.locationSize;B0++)q(u.location+B0);J.bindBuffer(J.ARRAY_BUFFER,Q0);for(let B0=0;B0<u.locationSize;B0++)_(u.location+B0,z0/u.locationSize,k0,$0,z0*A0,z0/u.locationSize*B0*A0,T0)}}else if(x!==void 0){let $0=x[K0];if($0!==void 0)switch($0.length){case 2:J.vertexAttrib2fv(u.location,$0);break;case 3:J.vertexAttrib3fv(u.location,$0);break;case 4:J.vertexAttrib4fv(u.location,$0);break;default:J.vertexAttrib1fv(u.location,$0)}}}}z()}function C(){T();for(let A in Z){let g=Z[A];for(let i in g){let P=g[i];for(let c in P){let a=P[c];for(let x in a)G(a[x].object),delete a[x];delete P[c]}}delete Z[A]}}function w(A){if(Z[A.id]===void 0)return;let g=Z[A.id];for(let i in g){let P=g[i];for(let c in P){let a=P[c];for(let x in a)G(a[x].object),delete a[x];delete P[c]}}delete Z[A.id]}function R(A){for(let g in Z){let i=Z[g];for(let P in i){let c=i[P];if(c[A.id]===void 0)continue;let a=c[A.id];for(let x in a)G(a[x].object),delete a[x];delete c[A.id]}}}function B(A){for(let g in Z){let i=Z[g],P=A.isInstancedMesh===!0?A.id:0,c=i[P];if(c===void 0)continue;for(let a in c){let x=c[a];for(let K0 in x)G(x[K0].object),delete x[K0];delete c[a]}if(delete i[P],Object.keys(i).length===0)delete Z[g]}}function T(){if(p(),X=!0,K===W)return;K=W,U(K.object)}function p(){W.geometry=null,W.program=null,W.wireframe=!1}return{setup:H,reset:T,resetDefaultState:p,dispose:C,releaseStatesOfGeometry:w,releaseStatesOfObject:B,releaseStatesOfProgram:R,initAttributes:V,enableAttribute:q,disableUnusedAttributes:z}}function j5(J,Q,$){let Z;function W(Y){Z=Y}function K(Y,U){J.drawArrays(Z,Y,U),$.update(U,Z,1)}function X(Y,U,G){if(G===0)return;J.drawArraysInstanced(Z,Y,U,G),$.update(U,Z,G)}function H(Y,U,G){if(G===0)return;Q.get("WEBGL_multi_draw").multiDrawArraysWEBGL(Z,Y,0,U,0,G);let N=0;for(let F=0;F<G;F++)N+=U[F];$.update(N,Z,1)}this.setMode=W,this.render=K,this.renderInstances=X,this.renderMultiDraw=H}function v5(J,Q,$,Z){let W;function K(){if(W!==void 0)return W;if(Q.has("EXT_texture_filter_anisotropic")===!0){let R=Q.get("EXT_texture_filter_anisotropic");W=J.getParameter(R.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else W=0;return W}function X(R){if(R!==p8&&Z.convert(R)!==J.getParameter(J.IMPLEMENTATION_COLOR_READ_FORMAT))return!1;return!0}function H(R){let B=R===PJ&&(Q.has("EXT_color_buffer_half_float")||Q.has("EXT_color_buffer_float"));if(R!==D8&&R!==g8&&!B&&Z.convert(R)!==J.getParameter(J.IMPLEMENTATION_COLOR_READ_TYPE))return!1;return!0}function Y(R){if(R==="highp"){if(J.getShaderPrecisionFormat(J.VERTEX_SHADER,J.HIGH_FLOAT).precision>0&&J.getShaderPrecisionFormat(J.FRAGMENT_SHADER,J.HIGH_FLOAT).precision>0)return"highp";R="mediump"}if(R==="mediump"){if(J.getShaderPrecisionFormat(J.VERTEX_SHADER,J.MEDIUM_FLOAT).precision>0&&J.getShaderPrecisionFormat(J.FRAGMENT_SHADER,J.MEDIUM_FLOAT).precision>0)return"mediump"}return"lowp"}let U=$.precision!==void 0?$.precision:"highp",G=Y(U);if(G!==U)C0("WebGLRenderer:",U,"not supported, using",G,"instead."),U=G;let E=$.reversedDepthBuffer===!0&&Q.has("EXT_clip_control"),N=$.logarithmicDepthBuffer===!0&&E===!1;if($.reversedDepthBuffer===!0&&E===!1)C0("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer.");if($.logarithmicDepthBuffer===!0&&E===!0)C0("WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.");let F=J.getParameter(J.MAX_TEXTURE_IMAGE_UNITS),L=J.getParameter(J.MAX_VERTEX_TEXTURE_IMAGE_UNITS),V=J.getParameter(J.MAX_TEXTURE_SIZE),q=J.getParameter(J.MAX_CUBE_MAP_TEXTURE_SIZE),O=J.getParameter(J.MAX_VERTEX_ATTRIBS),z=J.getParameter(J.MAX_VERTEX_UNIFORM_VECTORS),_=J.getParameter(J.MAX_VARYING_VECTORS),k=J.getParameter(J.MAX_FRAGMENT_UNIFORM_VECTORS),C=J.getParameter(J.MAX_SAMPLES),w=J.getParameter(J.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:K,getMaxPrecision:Y,textureFormatReadable:X,textureTypeReadable:H,precision:U,logarithmicDepthBuffer:N,reversedDepthBuffer:E,maxTextures:F,maxVertexTextures:L,maxTextureSize:V,maxCubemapSize:q,maxAttributes:O,maxVertexUniforms:z,maxVaryings:_,maxFragmentUniforms:k,maxSamples:C,samples:w}}function y5(J){let Q=this,$=null,Z=0,W=!1,K=!1,X=new Z8,H=new y0,Y={value:null,needsUpdate:!1};this.uniform=Y,this.numPlanes=0,this.numIntersection=0,this.init=function(E,N){let F=E.length!==0||N||Z!==0||W;return W=N,Z=E.length,F},this.beginShadows=function(){K=!0,G(null)},this.endShadows=function(){K=!1},this.setGlobalState=function(E,N){$=G(E,N,0)},this.setState=function(E,N,F){let{clippingPlanes:L,clipIntersection:V,clipShadows:q}=E,O=J.get(E);if(!W||L===null||L.length===0||K&&!q)if(K)G(null);else U();else{let z=K?0:Z,_=z*4,k=O.clippingState||null;Y.value=k,k=G(L,N,_,F);for(let C=0;C!==_;++C)k[C]=$[C];O.clippingState=k,this.numIntersection=V?this.numPlanes:0,this.numPlanes+=z}};function U(){if(Y.value!==$)Y.value=$,Y.needsUpdate=Z>0;Q.numPlanes=Z,Q.numIntersection=0}function G(E,N,F,L){let V=E!==null?E.length:0,q=null;if(V!==0){if(q=Y.value,L!==!0||q===null){let O=F+V*4,z=N.matrixWorldInverse;if(H.getNormalMatrix(z),q===null||q.length<O)q=new Float32Array(O);for(let _=0,k=F;_!==V;++_,k+=4)X.copy(E[_]).applyMatrix4(z,H),X.normal.toArray(q,k),q[k+3]=X.constant}Y.value=q,Y.needsUpdate=!0}return Q.numPlanes=V,Q.numIntersection=0,q}}class TQ extends VJ{constructor(J=1,Q={}){super(J,J,Q);this.isWebGLCubeRenderTarget=!0;let $={width:J,height:J,depth:1},Z=[$,$,$,$,$,$];this.texture=new OQ(Z),this._setTextureOptions(Q),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(J,Q){this.texture.type=Q.type,this.texture.colorSpace=Q.colorSpace,this.texture.generateMipmaps=Q.generateMipmaps,this.texture.minFilter=Q.minFilter,this.texture.magFilter=Q.magFilter;let $={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},Z=new E7(5,5,5),W=new NJ({name:"CubemapFromEquirect",uniforms:P9($.uniforms),vertexShader:$.vertexShader,fragmentShader:$.fragmentShader,side:cJ,blending:b8});W.uniforms.tEquirect.value=Q;let K=new r0(Z,W),X=Q.minFilter;if(Q.minFilter===L8)Q.minFilter=fJ;return new K6(1,10,this).update(J,K),Q.minFilter=X,K.geometry.dispose(),K.material.dispose(),this}clear(J,Q=!0,$=!0,Z=!0){let W=J.getRenderTarget();for(let K=0;K<6;K++)J.setRenderTarget(this,K),J.clear(Q,$,Z);J.setRenderTarget(W)}}var eK=256,h5=3,f5=20,BX=256,zX=16,b5=3,x5=new v,g5=new R0;class AQ{constructor(J){this._renderer=J,this._cubeSize=0,this._sourceTarget=null,this._cubeCamera=new K6(1,10,null),this._boxMesh=new r0(new E7(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null,this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(J,Q=0,$=0.1,Z=100,W={}){let{size:K=256,position:X=x5}=W,H=this._renderer;this._setSize(K);let Y=this._allocateTarget(),U=this._getSourceTarget(!0);if(Q>0)U.texture.mipmapsAutoUpdate=!1;let{autoClear:G,autoClearColor:E,autoClearDepth:N,autoClearStencil:F}=H,L=J.background;if(H.autoClear=!0,H.autoClearColor=!0,H.autoClearDepth=!0,H.autoClearStencil=!0,L===null)J.background=H.getClearColor(g5);let V=new K6($,Z,U);if(V.position.copy(X),V.update(H,J),H.autoClear=G,H.autoClearColor=E,H.autoClearDepth=N,H.autoClearStencil=F,J.background=L,Q>0)U.texture.mipmapsAutoUpdate=!0,this._blur(Y,Q);return this._applyPMREM(Y),Y}fromEquirectangular(J,Q=null){return this._fromTexture(J,Q)}fromCubemap(J,Q=null){return this._fromTexture(J,Q)}compileCubemapShader(){if(this._cubemapMaterial===null)this._cubemapMaterial=$X(),this._compileMaterial(this._cubemapMaterial)}compileEquirectangularShader(){if(this._equirectMaterial===null)this._equirectMaterial=QX(),this._compileMaterial(this._equirectMaterial)}dispose(){if(this._sourceTarget!==null)this._sourceTarget.dispose();if(this._cubemapMaterial!==null)this._cubemapMaterial.dispose();if(this._equirectMaterial!==null)this._equirectMaterial.dispose();if(this._blurMaterial!==null)this._blurMaterial.dispose();if(this._ggxMaterial!==null)this._ggxMaterial.dispose();if(this._integrationMaterial!==null)this._integrationMaterial.dispose();this._boxMesh.geometry.dispose()}static lodToRoughness(J,Q){return Q>0?1-Math.sqrt(1-J/Q):0}_setSize(J){this._cubeSize=Math.max(eK,KZ(J))}_fromTexture(J,Q){if(J.mapping===d7||J.mapping===$7)this._setSize(J.image.length===0?eK:J.image[0].width||J.image[0].image.width);else this._setSize(J.image.width/4);let $=Q||this._allocateTarget();return this._textureToCubemap(J),this._applyPMREM($),$}_allocateTarget(){let J=this._cubeSize,Q=JX(J,!1,!1),$=Math.log2(J)-h5;for(let Z=0;Z<=$;Z++)Q.texture.mipmaps.push({width:J>>Z,height:J>>Z});return Q.texture.name="PMREM",Q.texture.isPMREMTexture=!0,Q}_getSourceTarget(J=!1){let Q=this._cubeSize,$=this._sourceTarget;if($===null||$.width!==Q||J&&$.depthBuffer===!1){if($!==null)$.dispose();this._sourceTarget=JX(Q,!0,J)}return this._sourceTarget}_compileMaterial(J){this._boxMesh.material=J,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}_renderCube(J,Q,$){let Z=this._boxMesh,W=this._cubeCamera;Z.material=$,W.renderTarget=J,W.activeMipmapLevel=Q;let K=J.width>>Q;J.viewport.set(0,0,K,K),W.update(this._renderer,Z),J.viewport.set(0,0,J.width,J.height)}_textureToCubemap(J){let Q;if(J.mapping===d7||J.mapping===$7){if(this._cubemapMaterial===null)this._cubemapMaterial=$X();Q=this._cubemapMaterial,Q.uniforms.flipEnvMap.value=J.isRenderTargetTexture===!1?-1:1}else{if(this._equirectMaterial===null)this._equirectMaterial=QX();Q=this._equirectMaterial}Q.uniforms.envMap.value=J,this._renderCube(this._getSourceTarget(),0,Q)}_applyPMREM(J){if(this._ggxMaterial===null)this._ggxMaterial=p5(),this._integrationMaterial=m5();let Q=this._cubeSize,$=J.texture.mipmaps.length-1,Z=this._ggxMaterial.uniforms;Z.envMap.value=this._sourceTarget.texture;let W=this._integrationMaterial.uniforms;W.envMap.value=this._sourceTarget.texture,W.sourceLod.value=Math.log2(Q/zX);for(let K=0;K<=$;K++){let X=AQ.lodToRoughness(K,$);if(K>$-b5)W.roughness.value=X,this._renderCube(J,K,this._integrationMaterial);else{let H=X>0?Math.log2(Q)+0.5*Math.log2(6/(BX*Math.pow(X,4)))+0.5:0;Z.roughness.value=X,Z.lodBias.value=H,this._renderCube(J,K,this._ggxMaterial)}}}_blur(J,Q){if(this._blurMaterial===null)this._blurMaterial=l5();let $=this._blurMaterial,Z=$.uniforms,W=this._sourceTarget;Z.sigma.value=Math.min(Q,Math.PI)/Math.SQRT2,Z.envMap.value=W.texture,this._renderCube(J,0,$),Z.envMap.value=J.texture,this._renderCube(W,0,$)}}function JX(J,Q,$){return new TQ(J,{minFilter:L8,generateMipmaps:Q,type:PJ,colorSpace:tJ,depthBuffer:$})}function U6(J,Q,$){return new NJ({name:J,uniforms:Q,vertexShader:p0.cube_vert,fragmentShader:$,side:cJ,blending:b8,depthTest:!1,depthWrite:!1})}function p5(){return U6("PMREMGGXConvolution",{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${BX}u

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float lodBias;

		#include <common>

		// Van der Corput radical inverse
		float radicalInverse_VdC( uint bits ) {

			bits = ( bits << 16u ) | ( bits >> 16u );
			bits = ( ( bits & 0x55555555u ) << 1u ) | ( ( bits & 0xAAAAAAAAu ) >> 1u );
			bits = ( ( bits & 0x33333333u ) << 2u ) | ( ( bits & 0xCCCCCCCCu ) >> 2u );
			bits = ( ( bits & 0x0F0F0F0Fu ) << 4u ) | ( ( bits & 0xF0F0F0F0u ) >> 4u );
			bits = ( ( bits & 0x00FF00FFu ) << 8u ) | ( ( bits & 0xFF00FF00u ) >> 8u );
			return float( bits ) * 2.3283064365386963e-10; // / 0x100000000

		}

		// Hammersley sequence
		vec2 hammersley( uint i, uint N ) {

			return vec2( float( i ) / float( N ), radicalInverse_VdC( i ) );

		}

		void main() {

			vec3 N = normalize( vWorldDirection );

			// For very low roughness, just sample the environment directly
			if ( roughness < 0.001 ) {

				gl_FragColor = vec4( textureLod( envMap, N, 0.0 ).rgb, 1.0 );
				return;

			}

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			// Tangent space basis for VNDF sampling
			vec3 up = abs( N.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, N ) );
			vec3 bitangent = cross( N, tangent );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			for ( uint i = 0u; i < GGX_SAMPLES; i ++ ) {

				vec2 Xi = hammersley( i, GGX_SAMPLES );

				// With V = N, sample the reflected direction directly.
				float invQ = 1.0 / ( 1.0 - Xi.x + alpha2 * Xi.x );
				float NdotL = ( 1.0 - Xi.x - alpha2 * Xi.x ) * invQ;

				if ( NdotL > 0.0 ) {

					float phi = 2.0 * PI * Xi.y;
					float sinTheta = 2.0 * alpha * sqrt( Xi.x * ( 1.0 - Xi.x ) ) * invQ;
					vec3 L = N * NdotL + ( tangent * cos( phi ) + bitangent * sin( phi ) ) * sinTheta;

					// Match the source mip to the sample's solid angle. The terms
					// independent of the sample are precomputed in lodBias.
					float d = alpha2 * invQ;
					float lod = max( log2( d ) + lodBias, 0.0 );

					// Weight by NdotL for the split-sum approximation
					prefilteredColor += textureLod( envMap, L, lod ).rgb * NdotL;
					totalWeight += NdotL;

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function m5(){return U6("PMREMGGXIntegration",{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:zX}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float sourceLod;
		uniform int sourceSize;

		void main() {

			vec3 N = normalize( vWorldDirection );

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			float texelSize = 2.0 / float( sourceSize );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			// Pair opposite texels: only the one in N's hemisphere contributes.
			for ( int face = 0; face < 3; face ++ ) {

				for ( int y = 0; y < sourceSize; y ++ ) {

					for ( int x = 0; x < sourceSize; x ++ ) {

						vec2 uv = ( vec2( x, y ) + 0.5 ) * texelSize - 1.0;
						vec3 texelDirection = face == 0 ? vec3( 1.0, uv ) : ( face == 1 ? vec3( uv.x, 1.0, uv.y ) : vec3( uv, 1.0 ) );

						float invDistance = inversesqrt( 1.0 + dot( uv, uv ) );
						float NdotL = dot( N, texelDirection );
						texelDirection *= NdotL < 0.0 ? - 1.0 : 1.0;
						NdotL = abs( NdotL ) * invDistance;

						// With V = N, NdotH squared is ( 1 + NdotL ) / 2. Common factors
						// in the GGX distribution and texel solid angle cancel when normalized.
						float d = 1.0 + alpha2 + ( alpha2 - 1.0 ) * NdotL;
						float weight = NdotL * invDistance * invDistance * invDistance / ( d * d );

						prefilteredColor += textureLod( envMap, texelDirection, sourceLod ).rgb * weight;
						totalWeight += weight;

					}

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function l5(){return U6("PMREMSphericalGaussianBlur",{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${f5}
		#define GOLDEN_ANGLE 2.39996322973

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float sigma;

		#include <common>

		void main() {

			vec3 outputDirection = normalize( vWorldDirection );

			vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, outputDirection ) );
			vec3 bitangent = cross( outputDirection, tangent );

			// Truncate the kernel at three standard deviations or at the antipode.
			float thetaMax = min( 3.0 * sigma, PI );
			float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

			vec3 accumColor = vec3( 0.0 );
			float accumWeight = 0.0;

			for ( int i = 0; i < SAMPLES; i ++ ) {

				// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
				float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
				float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
				float phi = float( i ) * GOLDEN_ANGLE;

				vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
				vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

				// Correct the planar sample density to solid angle.
				float weight = sin( theta ) / theta;

				accumColor += weight * textureLod( envMap, sampleDirection, 0.0 ).rgb;
				accumWeight += weight;

			}

			gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

		}
	`)}function QX(){return U6("PMREMEquirectangularToCubemap",{envMap:{value:null}},`

		varying vec3 vWorldDirection;

		uniform sampler2D envMap;

		#include <common>

		void main() {

			// Average four subpixel samples to preserve small, bright features.
			vec3 direction = normalize( vWorldDirection );
			vec3 dx = dFdx( direction ) * 0.25;
			vec3 dy = dFdy( direction ) * 0.25;

			vec3 color = textureLod( envMap, equirectUv( normalize( direction - dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction - dx + dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx + dy ) ), 0.0 ).rgb;
			gl_FragColor = vec4( color * 0.25, 1.0 );

		}
	`)}function $X(){return U6("PMREMCubemapToCubemap",{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureCube( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) ).rgb, 1.0 );

		}
	`)}function d5(J){let Q=new WeakMap,$=new WeakMap,Z=null;function W(N,F=!1){if(N===null||N===void 0)return null;if(F)return X(N);return K(N)}function K(N){if(N&&N.isTexture){let F=N.mapping;if(F===n6||F===s6)if(Q.has(N)){let L=Q.get(N).texture;return H(L,N.mapping)}else{let L=N.image;if(L&&L.height>0){let V=new TQ(L.height);return V.fromEquirectangularTexture(J,N),Q.set(N,V),N.addEventListener("dispose",U),H(V.texture,N.mapping)}else return null}}return N}function X(N){if(N&&N.isTexture&&N.isPMREMTexture!==!0){let F=N.mapping,L=F===n6||F===s6,V=F===d7||F===$7;if(L||V){let q=$.get(N),O=q!==void 0?q.texture.pmremVersion:0;if(N.isRenderTargetTexture&&N.pmremVersion!==O){if(Z===null)Z=new AQ(J);return q=L?Z.fromEquirectangular(N,q):Z.fromCubemap(N,q),q.texture.pmremVersion=N.pmremVersion,$.set(N,q),q.texture}else if(q!==void 0)return q.texture;else{let z=N.image;if(L&&z&&z.height>0||V&&z&&Y(z)){if(Z===null)Z=new AQ(J);return q=L?Z.fromEquirectangular(N):Z.fromCubemap(N),q.texture.pmremVersion=N.pmremVersion,$.set(N,q),N.addEventListener("dispose",G),q.texture}else return null}}}return N}function H(N,F){if(F===n6)N.mapping=d7;else if(F===s6)N.mapping=$7;return N}function Y(N){let F=0,L=6;for(let V=0;V<L;V++)if(N[V]!==void 0)F++;return F===L}function U(N){let F=N.target;F.removeEventListener("dispose",U);let L=Q.get(F);if(L!==void 0)Q.delete(F),L.dispose()}function G(N){let F=N.target;F.removeEventListener("dispose",G);let L=$.get(F);if(L!==void 0)$.delete(F),L.dispose()}function E(){if(Q=new WeakMap,$=new WeakMap,Z!==null)Z.dispose(),Z=null}return{get:W,dispose:E}}function u5(J){let Q={};function $(Z){if(Q[Z]!==void 0)return Q[Z];let W=J.getExtension(Z);return Q[Z]=W,W}return{has:function(Z){return $(Z)!==null},init:function(){$("EXT_color_buffer_float"),$("WEBGL_clip_cull_distance"),$("OES_texture_float_linear"),$("EXT_color_buffer_half_float"),$("WEBGL_multisampled_render_to_texture"),$("WEBGL_render_shared_exponent")},get:function(Z){let W=$(Z);if(W===null)M9("WebGLRenderer: "+Z+" extension not supported.");return W}}}function c5(J,Q,$,Z){let W={},K=new WeakMap,X=new FinalizationRegistry((L)=>delete W[L]);function H(L){Y(L.target)}function Y(L){if(L.index!==null)Q.remove(L.index);for(let q in L.attributes)Q.remove(L.attributes[q]);L.removeEventListener("dispose",H),delete W[L.id],X.unregister(L);let V=K.get(L);if(V)Q.remove(V),K.delete(L);if(Z.releaseStatesOfGeometry(L),L.isInstancedBufferGeometry===!0)delete L._maxInstanceCount;$.memory.geometries--}function U(L,V){if(W[V.id]!==void 0)return V;return V.addEventListener("dispose",H),W[V.id]=new WeakRef(V),X.register(V,V.id,V),$.memory.geometries++,V}function G(L){let V=L.attributes;for(let q in V)Q.update(V[q],J.ARRAY_BUFFER)}function E(L){let V=L.index,q=L.attributes.position,O=0;if(q===void 0)return;let z=V!==null?V.array.length:q.array.length/3-1,k=new(q.count>=65535?YQ:HQ)(Math.ceil(z/3)*6,1),C=k.array;if(V!==null){let R=V.array;O=V.version;for(let B=0,T=0;B<z;B+=3){let p=R[B+0],A=R[B+1],g=R[B+2];C[T++]=p,C[T++]=A,C[T++]=A,C[T++]=g,C[T++]=g,C[T++]=p}}else{O=q.version;for(let R=0,B=0;R<z;R+=3){let T=R+0,p=R+1,A=R+2;C[B++]=T,C[B++]=p,C[B++]=p,C[B++]=A,C[B++]=A,C[B++]=T}}k.version=O;let w=K.get(L);if(w)Q.remove(w);K.set(L,k)}function N(L){let V=K.get(L);if(V){let q=L.index;if(q!==null){if(V.version<q.version)E(L)}}else E(L);return K.get(L)}function F(){for(let L in W){let V=W[L].deref();if(V!==void 0)Y(V)}}return{get:U,update:G,getWireframeAttribute:N,dispose:F}}function n5(J,Q,$){let Z;function W(E){Z=E}let K,X;function H(E){K=E.type,X=E.bytesPerElement}function Y(E,N){J.drawElements(Z,N,K,E*X),$.update(N,Z,1)}function U(E,N,F){if(F===0)return;J.drawElementsInstanced(Z,N,K,E*X,F),$.update(N,Z,F)}function G(E,N,F){if(F===0)return;Q.get("WEBGL_multi_draw").multiDrawElementsWEBGL(Z,N,0,K,E,0,F);let V=0;for(let q=0;q<F;q++)V+=N[q];$.update(V,Z,1)}this.setMode=W,this.setIndex=H,this.render=Y,this.renderInstances=U,this.renderMultiDraw=G}function s5(J){let Q={geometries:0,textures:0},$={frame:0,calls:0,triangles:0,points:0,lines:0};function Z(K,X,H){switch($.calls++,X){case J.TRIANGLES:$.triangles+=H*(K/3);break;case J.LINES:$.lines+=H*(K/2);break;case J.LINE_STRIP:$.lines+=H*(K-1);break;case J.LINE_LOOP:$.lines+=H*K;break;case J.POINTS:$.points+=H*K;break;default:j0("WebGLInfo: Unknown draw mode:",X);break}}function W(){$.calls=0,$.triangles=0,$.points=0,$.lines=0}return{memory:Q,render:$,programs:null,autoReset:!0,reset:W,update:Z}}function i5(J,Q,$){let Z=new WeakMap,W=new a0;function K(X,H,Y){let U=X.morphTargetInfluences,G=H.morphAttributes.position||H.morphAttributes.normal||H.morphAttributes.color,E=G!==void 0?G.length:0,N=Z.get(H);if(N===void 0||N.count!==E){let T=function(){R.dispose(),Z.delete(H),H.removeEventListener("dispose",T)};if(N!==void 0)N.texture.dispose();let F=H.morphAttributes.position!==void 0,L=H.morphAttributes.normal!==void 0,V=H.morphAttributes.color!==void 0,q=H.morphAttributes.position||[],O=H.morphAttributes.normal||[],z=H.morphAttributes.color||[],_=0;if(F===!0)_=1;if(L===!0)_=2;if(V===!0)_=3;let k=H.attributes.position.count*_,C=1;if(k>Q.maxTextureSize)C=Math.ceil(k/Q.maxTextureSize),k=Q.maxTextureSize;let w=new Float32Array(k*C*4*E),R=new WQ(w,k,C,E);R.type=g8,R.needsUpdate=!0;let B=_*4;for(let p=0;p<E;p++){let A=q[p],g=O[p],i=z[p],P=k*C*4*p;for(let c=0;c<A.count;c++){let a=c*B;if(F===!0)W.fromBufferAttribute(A,c),w[P+a+0]=W.x,w[P+a+1]=W.y,w[P+a+2]=W.z,w[P+a+3]=0;if(L===!0)W.fromBufferAttribute(g,c),w[P+a+4]=W.x,w[P+a+5]=W.y,w[P+a+6]=W.z,w[P+a+7]=0;if(V===!0)W.fromBufferAttribute(i,c),w[P+a+8]=W.x,w[P+a+9]=W.y,w[P+a+10]=W.z,w[P+a+11]=i.itemSize===4?W.w:1}}N={count:E,texture:R,size:new L0(k,C)},Z.set(H,N),H.addEventListener("dispose",T)}if(X.isInstancedMesh===!0&&X.morphTexture!==null)Y.getUniforms().setValue(J,"morphTexture",X.morphTexture,$);else{let F=0;for(let V=0;V<U.length;V++)F+=U[V];let L=H.morphTargetsRelative?1:1-F;Y.getUniforms().setValue(J,"morphTargetBaseInfluence",L),Y.getUniforms().setValue(J,"morphTargetInfluences",U)}Y.getUniforms().setValue(J,"morphTargetsTexture",N.texture,$),Y.getUniforms().setValue(J,"morphTargetsTextureSize",N.size)}return{update:K}}function o5(J,Q,$,Z,W){let K=new WeakMap;function X(U){let G=W.render.frame,E=U.geometry,N=Q.get(U,E);if(K.get(N)!==G)Q.update(N),K.set(N,G);if(U.isInstancedMesh){if(U.hasEventListener("dispose",Y)===!1)U.addEventListener("dispose",Y);if(K.get(U)!==G){if($.update(U.instanceMatrix,J.ARRAY_BUFFER),U.instanceColor!==null)$.update(U.instanceColor,J.ARRAY_BUFFER);K.set(U,G)}}if(U.isSkinnedMesh){let F=U.skeleton;if(K.get(F)!==G)F.update(),K.set(F,G)}return N}function H(){K=new WeakMap}function Y(U){let G=U.target;if(G.removeEventListener("dispose",Y),Z.releaseStatesOfObject(G),$.remove(G.instanceMatrix),G.instanceColor!==null)$.remove(G.instanceColor)}return{update:X,dispose:H}}var a5={[f7]:"LINEAR_TONE_MAPPING",[b7]:"REINHARD_TONE_MAPPING",[x7]:"CINEON_TONE_MAPPING",[g7]:"ACES_FILMIC_TONE_MAPPING",[m7]:"AGX_TONE_MAPPING",[l7]:"NEUTRAL_TONE_MAPPING",[p7]:"CUSTOM_TONE_MAPPING"};function r5(J,Q,$,Z,W,K){let X=new VJ(Q,$,{type:J,depthBuffer:W,stencilBuffer:K,samples:Z?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),H=null,Y=null,U=null,G=new EJ;G.setAttribute("position",new YJ([-1,3,0,-1,-1,0,3,-1,0],3)),G.setAttribute("uv",new YJ([0,2,0,0,2,0],2));let E=new Q6({uniforms:{tDiffuse:{value:null}},vertexShader:`
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,fragmentShader:`
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,depthTest:!1,depthWrite:!1}),N=new r0(G,E),F=new U9(-1,1,1,-1,0,1),L=null,V=null,q=!1,O,z=null,_=[],k=!1;this.setSize=function(C,w){if(X.setSize(C,w),H!==null)H.setSize(C,w);if(Y!==null)Y.setSize(C,w);for(let R=0;R<_.length;R++){let B=_[R];if(B.setSize)B.setSize(C,w)}},this.setEffects=function(C){_=C,k=_.length>0&&_[0].isRenderPass===!0;let{width:w,height:R}=X;if(_.length>0&&H===null)H=new VJ(w,R,{type:PJ,depthBuffer:!1,stencilBuffer:!1}),Y=new VJ(w,R,{type:PJ,depthBuffer:!1,stencilBuffer:!1});let B=W===!0&&_.some((T)=>T.needsDepthTexture===!0);if(B!==(X.depthTexture!==null)){if(B===!0&&U===null){if(U=new W9(w,R),K===!0)U.format=Z9,U.type=_9}X.dispose(),X.depthTexture=B?U:null,X.resolveDepthBuffer=B,X.storeMultisampledDepthBuffer=B}for(let T=0;T<_.length;T++){let p=_[T];if(p.setSize)p.setSize(w,R);if(B&&p.needsDepthTexture===!0&&p.setDepthTexture)p.setDepthTexture(U)}},this.begin=function(C,w){if(q)return!1;if(C.toneMapping===W8&&_.length===0)return!1;if(z=w,w!==null){let{width:R,height:B}=w;if(X.width!==R||X.height!==B)this.setSize(R,B)}if(k===!1)C.setRenderTarget(X);return O=C.toneMapping,C.toneMapping=W8,!0},this.hasRenderPass=function(){return k},this.end=function(C,w){C.toneMapping=O,q=!0;let R=X,B=H;for(let T=0;T<_.length;T++){let p=_[T];if(p.enabled===!1)continue;if(p.render(C,B,R,w),p.needsSwap!==!1)R=B,B=B===H?Y:H}if(L!==C.outputColorSpace||V!==C.toneMapping){if(L=C.outputColorSpace,V=C.toneMapping,E.defines={},g0.getTransfer(L)===e0)E.defines.SRGB_TRANSFER="";let T=a5[V];if(T)E.defines[T]="";E.needsUpdate=!0}E.uniforms.tDiffuse.value=R.texture,C.setRenderTarget(z),C.render(N,F),z=null,q=!1},this.isCompositing=function(){return q},this.dispose=function(){if(X.dispose(),H!==null)H.dispose();if(Y!==null)Y.dispose();G.dispose(),E.dispose()}}var _X=new FJ,IX=new W9(1,1),CX=new LQ(1),wX=new WQ,PX=new GZ,AX=new OQ,ZX=[],WX=[],KX=new Float32Array(16),XX=new Float32Array(9),HX=new Float32Array(4);function O7(J,Q,$){let Z=J[0];if(Z<=0||Z>0)return J;let W=Q*$,K=ZX[W];if(K===void 0)K=new Float32Array(W),ZX[W]=K;if(Q!==0){Z.toArray(K,0);for(let X=1,H=0;X!==Q;++X)H+=$,J[X].toArray(K,H)}return K}function kJ(J,Q){if(J.length!==Q.length)return!1;for(let $=0,Z=J.length;$<Z;$++)if(J[$]!==Q[$])return!1;return!0}function BJ(J,Q){for(let $=0,Z=Q.length;$<Z;$++)J[$]=Q[$]}function SQ(J,Q){let $=WX[Q];if($===void 0)$=new Int32Array(Q),WX[Q]=$;for(let Z=0;Z!==Q;++Z)$[Z]=J.allocateTextureUnit();return $}function t5(J,Q){let $=this.cache;if($[0]===Q)return;J.uniform1f(this.addr,Q),$[0]=Q}function e5(J,Q){let $=this.cache;if(Q.x!==void 0){if($[0]!==Q.x||$[1]!==Q.y)J.uniform2f(this.addr,Q.x,Q.y),$[0]=Q.x,$[1]=Q.y}else{if(kJ($,Q))return;J.uniform2fv(this.addr,Q),BJ($,Q)}}function JE(J,Q){let $=this.cache;if(Q.x!==void 0){if($[0]!==Q.x||$[1]!==Q.y||$[2]!==Q.z)J.uniform3f(this.addr,Q.x,Q.y,Q.z),$[0]=Q.x,$[1]=Q.y,$[2]=Q.z}else if(Q.r!==void 0){if($[0]!==Q.r||$[1]!==Q.g||$[2]!==Q.b)J.uniform3f(this.addr,Q.r,Q.g,Q.b),$[0]=Q.r,$[1]=Q.g,$[2]=Q.b}else{if(kJ($,Q))return;J.uniform3fv(this.addr,Q),BJ($,Q)}}function QE(J,Q){let $=this.cache;if(Q.x!==void 0){if($[0]!==Q.x||$[1]!==Q.y||$[2]!==Q.z||$[3]!==Q.w)J.uniform4f(this.addr,Q.x,Q.y,Q.z,Q.w),$[0]=Q.x,$[1]=Q.y,$[2]=Q.z,$[3]=Q.w}else{if(kJ($,Q))return;J.uniform4fv(this.addr,Q),BJ($,Q)}}function $E(J,Q){let $=this.cache,Z=Q.elements;if(Z===void 0){if(kJ($,Q))return;J.uniformMatrix2fv(this.addr,!1,Q),BJ($,Q)}else{if(kJ($,Z))return;HX.set(Z),J.uniformMatrix2fv(this.addr,!1,HX),BJ($,Z)}}function ZE(J,Q){let $=this.cache,Z=Q.elements;if(Z===void 0){if(kJ($,Q))return;J.uniformMatrix3fv(this.addr,!1,Q),BJ($,Q)}else{if(kJ($,Z))return;XX.set(Z),J.uniformMatrix3fv(this.addr,!1,XX),BJ($,Z)}}function WE(J,Q){let $=this.cache,Z=Q.elements;if(Z===void 0){if(kJ($,Q))return;J.uniformMatrix4fv(this.addr,!1,Q),BJ($,Q)}else{if(kJ($,Z))return;KX.set(Z),J.uniformMatrix4fv(this.addr,!1,KX),BJ($,Z)}}function KE(J,Q){let $=this.cache;if($[0]===Q)return;J.uniform1i(this.addr,Q),$[0]=Q}function XE(J,Q){let $=this.cache;if(Q.x!==void 0){if($[0]!==Q.x||$[1]!==Q.y)J.uniform2i(this.addr,Q.x,Q.y),$[0]=Q.x,$[1]=Q.y}else{if(kJ($,Q))return;J.uniform2iv(this.addr,Q),BJ($,Q)}}function HE(J,Q){let $=this.cache;if(Q.x!==void 0){if($[0]!==Q.x||$[1]!==Q.y||$[2]!==Q.z)J.uniform3i(this.addr,Q.x,Q.y,Q.z),$[0]=Q.x,$[1]=Q.y,$[2]=Q.z}else{if(kJ($,Q))return;J.uniform3iv(this.addr,Q),BJ($,Q)}}function YE(J,Q){let $=this.cache;if(Q.x!==void 0){if($[0]!==Q.x||$[1]!==Q.y||$[2]!==Q.z||$[3]!==Q.w)J.uniform4i(this.addr,Q.x,Q.y,Q.z,Q.w),$[0]=Q.x,$[1]=Q.y,$[2]=Q.z,$[3]=Q.w}else{if(kJ($,Q))return;J.uniform4iv(this.addr,Q),BJ($,Q)}}function UE(J,Q){let $=this.cache;if($[0]===Q)return;J.uniform1ui(this.addr,Q),$[0]=Q}function GE(J,Q){let $=this.cache;if(Q.x!==void 0){if($[0]!==Q.x||$[1]!==Q.y)J.uniform2ui(this.addr,Q.x,Q.y),$[0]=Q.x,$[1]=Q.y}else{if(kJ($,Q))return;J.uniform2uiv(this.addr,Q),BJ($,Q)}}function EE(J,Q){let $=this.cache;if(Q.x!==void 0){if($[0]!==Q.x||$[1]!==Q.y||$[2]!==Q.z)J.uniform3ui(this.addr,Q.x,Q.y,Q.z),$[0]=Q.x,$[1]=Q.y,$[2]=Q.z}else{if(kJ($,Q))return;J.uniform3uiv(this.addr,Q),BJ($,Q)}}function NE(J,Q){let $=this.cache;if(Q.x!==void 0){if($[0]!==Q.x||$[1]!==Q.y||$[2]!==Q.z||$[3]!==Q.w)J.uniform4ui(this.addr,Q.x,Q.y,Q.z,Q.w),$[0]=Q.x,$[1]=Q.y,$[2]=Q.z,$[3]=Q.w}else{if(kJ($,Q))return;J.uniform4uiv(this.addr,Q),BJ($,Q)}}function jQ(J){if(J.version===0)J.compareFunction=QZ,J.needsUpdate=!0;return J}function qE(J,Q,$){let Z=this.cache,W=$.allocateTextureUnit();if(Z[0]!==W)J.uniform1i(this.addr,W),Z[0]=W;let K;if(this.type===J.SAMPLER_2D_SHADOW)K=jQ(IX);else K=_X;$.setTexture2D(Q||K,W)}function FE(J,Q,$){let Z=this.cache,W=$.allocateTextureUnit();if(Z[0]!==W)J.uniform1i(this.addr,W),Z[0]=W;$.setTexture3D(Q||PX,W)}function OE(J,Q,$){let Z=this.cache,W=$.allocateTextureUnit();if(Z[0]!==W)J.uniform1i(this.addr,W),Z[0]=W;let K;if(this.type===J.SAMPLER_CUBE_SHADOW)K=jQ(CX);else K=AX;$.setTextureCube(Q||K,W)}function RE(J,Q,$){let Z=this.cache,W=$.allocateTextureUnit();if(Z[0]!==W)J.uniform1i(this.addr,W),Z[0]=W;$.setTexture2DArray(Q||wX,W)}function LE(J){switch(J){case 5126:return t5;case 35664:return e5;case 35665:return JE;case 35666:return QE;case 35674:return $E;case 35675:return ZE;case 35676:return WE;case 5124:case 35670:return KE;case 35667:case 35671:return XE;case 35668:case 35672:return HE;case 35669:case 35673:return YE;case 5125:return UE;case 36294:return GE;case 36295:return EE;case 36296:return NE;case 35678:case 36198:case 36298:case 36306:case 35682:return qE;case 35679:case 36299:case 36307:return FE;case 35680:case 36300:case 36308:case 36293:return OE;case 36289:case 36303:case 36311:case 36292:return RE}}function DE(J,Q){J.uniform1fv(this.addr,Q)}function ME(J,Q){let $=O7(Q,this.size,2);J.uniform2fv(this.addr,$)}function VE(J,Q){let $=O7(Q,this.size,3);J.uniform3fv(this.addr,$)}function kE(J,Q){let $=O7(Q,this.size,4);J.uniform4fv(this.addr,$)}function BE(J,Q){let $=O7(Q,this.size,4);J.uniformMatrix2fv(this.addr,!1,$)}function zE(J,Q){let $=O7(Q,this.size,9);J.uniformMatrix3fv(this.addr,!1,$)}function _E(J,Q){let $=O7(Q,this.size,16);J.uniformMatrix4fv(this.addr,!1,$)}function IE(J,Q){J.uniform1iv(this.addr,Q)}function CE(J,Q){J.uniform2iv(this.addr,Q)}function wE(J,Q){J.uniform3iv(this.addr,Q)}function PE(J,Q){J.uniform4iv(this.addr,Q)}function AE(J,Q){J.uniform1uiv(this.addr,Q)}function TE(J,Q){J.uniform2uiv(this.addr,Q)}function SE(J,Q){J.uniform3uiv(this.addr,Q)}function jE(J,Q){J.uniform4uiv(this.addr,Q)}function vE(J,Q,$){let Z=this.cache,W=Q.length,K=SQ($,W);if(!kJ(Z,K))J.uniform1iv(this.addr,K),BJ(Z,K);let X;if(this.type===J.SAMPLER_2D_SHADOW)X=jQ(IX);else X=_X;for(let H=0;H!==W;++H)$.setTexture2D(Q[H]||X,K[H])}function yE(J,Q,$){let Z=this.cache,W=Q.length,K=SQ($,W);if(!kJ(Z,K))J.uniform1iv(this.addr,K),BJ(Z,K);for(let X=0;X!==W;++X)$.setTexture3D(Q[X]||PX,K[X])}function hE(J,Q,$){let Z=this.cache,W=Q.length,K=SQ($,W);if(!kJ(Z,K))J.uniform1iv(this.addr,K),BJ(Z,K);let X;if(this.type===J.SAMPLER_CUBE_SHADOW)X=jQ(CX);else X=AX;for(let H=0;H!==W;++H)$.setTextureCube(Q[H]||X,K[H])}function fE(J,Q,$){let Z=this.cache,W=Q.length,K=SQ($,W);if(!kJ(Z,K))J.uniform1iv(this.addr,K),BJ(Z,K);for(let X=0;X!==W;++X)$.setTexture2DArray(Q[X]||wX,K[X])}function bE(J){switch(J){case 5126:return DE;case 35664:return ME;case 35665:return VE;case 35666:return kE;case 35674:return BE;case 35675:return zE;case 35676:return _E;case 5124:case 35670:return IE;case 35667:case 35671:return CE;case 35668:case 35672:return wE;case 35669:case 35673:return PE;case 5125:return AE;case 36294:return TE;case 36295:return SE;case 36296:return jE;case 35678:case 36198:case 36298:case 36306:case 35682:return vE;case 35679:case 36299:case 36307:return yE;case 35680:case 36300:case 36308:case 36293:return hE;case 36289:case 36303:case 36311:case 36292:return fE}}class TX{constructor(J,Q,$){this.id=J,this.addr=$,this.cache=[],this.type=Q.type,this.setValue=LE(Q.type)}}class SX{constructor(J,Q,$){this.id=J,this.addr=$,this.cache=[],this.type=Q.type,this.size=Q.size,this.setValue=bE(Q.type)}}class jX{constructor(J){this.id=J,this.seq=[],this.map={}}setValue(J,Q,$){let Z=this.seq;for(let W=0,K=Z.length;W!==K;++W){let X=Z[W];X.setValue(J,Q[X.id],$)}}}var IZ=/(\w+)(\])?(\[|\.)?/g;function YX(J,Q){J.seq.push(Q),J.map[Q.id]=Q}function xE(J,Q,$){let Z=J.name,W=Z.length;IZ.lastIndex=0;while(!0){let K=IZ.exec(Z),X=IZ.lastIndex,H=K[1],Y=K[2]==="]",U=K[3];if(Y)H=H|0;if(U===void 0||U==="["&&X+2===W){YX($,U===void 0?new TX(H,J,Q):new SX(H,J,Q));break}else{let E=$.map[H];if(E===void 0)E=new jX(H),YX($,E);$=E}}}class Y6{constructor(J,Q){this.seq=[],this.map={};let $=J.getProgramParameter(Q,J.ACTIVE_UNIFORMS);for(let K=0;K<$;++K){let X=J.getActiveUniform(Q,K),H=J.getUniformLocation(Q,X.name);xE(X,H,this)}let Z=[],W=[];for(let K of this.seq)if(K.type===J.SAMPLER_2D_SHADOW||K.type===J.SAMPLER_CUBE_SHADOW||K.type===J.SAMPLER_2D_ARRAY_SHADOW)Z.push(K);else W.push(K);if(Z.length>0)this.seq=Z.concat(W)}setValue(J,Q,$,Z){let W=this.map[Q];if(W!==void 0)W.setValue(J,$,Z)}setOptional(J,Q,$){let Z=Q[$];if(Z!==void 0)this.setValue(J,$,Z)}static upload(J,Q,$,Z){for(let W=0,K=Q.length;W!==K;++W){let X=Q[W],H=$[X.id];if(H.needsUpdate!==!1)X.setValue(J,H.value,Z)}}static seqWithValue(J,Q){let $=[];for(let Z=0,W=J.length;Z!==W;++Z){let K=J[Z];if(K.id in Q)$.push(K)}return $}}function UX(J,Q,$){let Z=J.createShader(Q);return J.shaderSource(Z,$),J.compileShader(Z),Z}var gE=37297,pE=0;function mE(J,Q){let $=J.split(`
`),Z=[],W=Math.max(Q-6,0),K=Math.min(Q+6,$.length);for(let X=W;X<K;X++){let H=X+1;Z.push(`${H===Q?">":" "} ${H}: ${$[X]}`)}return Z.join(`
`)}var GX=new y0;function lE(J){g0._getMatrix(GX,g0.workingColorSpace,J);let Q=`mat3( ${GX.elements.map(($)=>$.toFixed(4))} )`;switch(g0.getTransfer(J)){case t$:return[Q,"LinearTransferOETF"];case e0:return[Q,"sRGBTransferOETF"];default:return C0("WebGLProgram: Unsupported color space: ",J),[Q,"LinearTransferOETF"]}}function EX(J,Q,$){let Z=J.getShaderParameter(Q,J.COMPILE_STATUS),K=(J.getShaderInfoLog(Q)||"").trim();if(Z&&K==="")return"";let X=/ERROR: 0:(\d+)/.exec(K);if(X){let H=parseInt(X[1]);return $.toUpperCase()+`

`+K+`

`+mE(J.getShaderSource(Q),H)}else return K}function dE(J,Q){let $=lE(Q);return[`vec4 ${J}( vec4 value ) {`,`	return ${$[1]}( vec4( ${$[0]} * value.rgb, value.a ) );`,"}"].join(`
`)}var uE={[f7]:"Linear",[b7]:"Reinhard",[x7]:"Cineon",[g7]:"ACESFilmic",[m7]:"AgX",[l7]:"Neutral",[p7]:"Custom"};function cE(J,Q){let $=uE[Q];if($===void 0)return C0("WebGLProgram: Unsupported toneMapping:",Q),"vec3 "+J+"( vec3 color ) { return LinearToneMapping( color ); }";return"vec3 "+J+"( vec3 color ) { return "+$+"ToneMapping( color ); }"}var PQ=new v;function nE(){g0.getLuminanceCoefficients(PQ);let J=PQ.x.toFixed(4),Q=PQ.y.toFixed(4),$=PQ.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${J}, ${Q}, ${$} );`,"\treturn dot( weights, rgb );","}"].join(`
`)}function sE(J){return[J.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",J.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(H6).join(`
`)}function iE(J){let Q=[];for(let $ in J){let Z=J[$];if(Z===!1)continue;Q.push("#define "+$+" "+Z)}return Q.join(`
`)}function oE(J,Q){let $={},Z=J.getProgramParameter(Q,J.ACTIVE_ATTRIBUTES);for(let W=0;W<Z;W++){let K=J.getActiveAttrib(Q,W),X=K.name,H=1;if(K.type===J.FLOAT_MAT2)H=2;if(K.type===J.FLOAT_MAT3)H=3;if(K.type===J.FLOAT_MAT4)H=4;$[X]={type:K.type,location:J.getAttribLocation(Q,X),locationSize:H}}return $}function H6(J){return J!==""}function NX(J,Q){let $=Q.numSpotLightShadows+Q.numSpotLightMaps-Q.numSpotLightShadowsWithMaps;return J.replace(/NUM_SUN_LIGHTS/g,Q.numSunLights).replace(/NUM_DIR_LIGHTS/g,Q.numDirLights).replace(/NUM_SPOT_LIGHTS/g,Q.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,Q.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,$).replace(/NUM_RECT_AREA_LIGHTS/g,Q.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,Q.numPointLights).replace(/NUM_HEMI_LIGHTS/g,Q.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,Q.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,Q.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,Q.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,Q.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,Q.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,Q.numLightProbeGrids)}function qX(J,Q){return J.replace(/NUM_CLIPPING_PLANES/g,Q.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,Q.numClippingPlanes-Q.numClipIntersection)}var aE=/^[ \t]*#include +<([\w\d./]+)>/gm;function wZ(J){return J.replace(aE,rE)}function rE(J,Q){let $=p0[Q];if($===void 0)throw new Error("THREE.WebGLProgram: Can not resolve #include <"+Q+">");return wZ($)}var tE=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function FX(J){return J.replace(tE,eE)}function eE(J,Q,$,Z){let W="";for(let K=parseInt(Q);K<parseInt($);K++)W+=Z.replace(/\[\s*i\s*\]/g,"[ "+K+" ]").replace(/UNROLLED_LOOP_INDEX/g,K);return W}function OX(J){let Q=`precision ${J.precision} float;
	precision ${J.precision} int;
	precision ${J.precision} sampler2D;
	precision ${J.precision} samplerCube;
	precision ${J.precision} sampler3D;
	precision ${J.precision} sampler2DArray;
	precision ${J.precision} sampler2DShadow;
	precision ${J.precision} samplerCubeShadow;
	precision ${J.precision} sampler2DArrayShadow;
	precision ${J.precision} isampler2D;
	precision ${J.precision} isampler3D;
	precision ${J.precision} isamplerCube;
	precision ${J.precision} isampler2DArray;
	precision ${J.precision} usampler2D;
	precision ${J.precision} usampler3D;
	precision ${J.precision} usamplerCube;
	precision ${J.precision} usampler2DArray;
	`;if(J.precision==="highp")Q+=`
#define HIGH_PRECISION`;else if(J.precision==="mediump")Q+=`
#define MEDIUM_PRECISION`;else if(J.precision==="lowp")Q+=`
#define LOW_PRECISION`;return Q}var JN={[h7]:"SHADOWMAP_TYPE_PCF",[J7]:"SHADOWMAP_TYPE_VSM"};function QN(J){return JN[J.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}var $N={[$7]:"ENVMAP_MODE_REFRACTION"};function ZN(J){if(J.envMap===!1)return"ENVMAP_MODE_REFLECTION";return $N[J.envMapMode]||"ENVMAP_MODE_REFLECTION"}var WN={[zK]:"ENVMAP_BLENDING_MULTIPLY",[_K]:"ENVMAP_BLENDING_MIX",[IK]:"ENVMAP_BLENDING_ADD"};function KN(J){if(J.envMap===!1)return"ENVMAP_BLENDING_NONE";return WN[J.combine]||"ENVMAP_BLENDING_NONE"}function XN(J,Q,$,Z){let W=J.getContext(),K=$.defines,X=$.vertexShader,H=$.fragmentShader,Y=QN($),U=$.envMapPMREM===!0?"ENVMAP_TYPE_PMREM":"ENVMAP_TYPE_CUBE",G=ZN($),E=KN($),N=sE($),F=iE(K),L=W.createProgram(),V,q,O=$.glslVersion?"#version "+$.glslVersion+`
`:"";if($.isRawShaderMaterial){if(V=["#define SHADER_TYPE "+$.shaderType,"#define SHADER_NAME "+$.shaderName,F].filter(H6).join(`
`),V.length>0)V+=`
`;if(q=["#define SHADER_TYPE "+$.shaderType,"#define SHADER_NAME "+$.shaderName,F].filter(H6).join(`
`),q.length>0)q+=`
`}else V=[OX($),"#define SHADER_TYPE "+$.shaderType,"#define SHADER_NAME "+$.shaderName,F,$.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",$.batching?"#define USE_BATCHING":"",$.batchingColor?"#define USE_BATCHING_COLOR":"",$.instancing?"#define USE_INSTANCING":"",$.instancingColor?"#define USE_INSTANCING_COLOR":"",$.instancingMorph?"#define USE_INSTANCING_MORPH":"",$.useFog&&$.fog?"#define USE_FOG":"",$.useFog&&$.fogExp2?"#define FOG_EXP2":"",$.map?"#define USE_MAP":"",$.envMap?"#define USE_ENVMAP":"",$.envMap?"#define "+G:"",$.lightMap?"#define USE_LIGHTMAP":"",$.aoMap?"#define USE_AOMAP":"",$.bumpMap?"#define USE_BUMPMAP":"",$.normalMap?"#define USE_NORMALMAP":"",$.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",$.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",$.displacementMap?"#define USE_DISPLACEMENTMAP":"",$.emissiveMap?"#define USE_EMISSIVEMAP":"",$.anisotropy?"#define USE_ANISOTROPY":"",$.anisotropyMap?"#define USE_ANISOTROPYMAP":"",$.clearcoatMap?"#define USE_CLEARCOATMAP":"",$.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",$.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",$.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",$.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",$.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",$.specularMap?"#define USE_SPECULARMAP":"",$.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",$.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",$.roughnessMap?"#define USE_ROUGHNESSMAP":"",$.metalnessMap?"#define USE_METALNESSMAP":"",$.alphaMap?"#define USE_ALPHAMAP":"",$.alphaHash?"#define USE_ALPHAHASH":"",$.transmission?"#define USE_TRANSMISSION":"",$.transmissionMap?"#define USE_TRANSMISSIONMAP":"",$.thicknessMap?"#define USE_THICKNESSMAP":"",$.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",$.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",$.mapUv?"#define MAP_UV "+$.mapUv:"",$.alphaMapUv?"#define ALPHAMAP_UV "+$.alphaMapUv:"",$.lightMapUv?"#define LIGHTMAP_UV "+$.lightMapUv:"",$.aoMapUv?"#define AOMAP_UV "+$.aoMapUv:"",$.emissiveMapUv?"#define EMISSIVEMAP_UV "+$.emissiveMapUv:"",$.bumpMapUv?"#define BUMPMAP_UV "+$.bumpMapUv:"",$.normalMapUv?"#define NORMALMAP_UV "+$.normalMapUv:"",$.displacementMapUv?"#define DISPLACEMENTMAP_UV "+$.displacementMapUv:"",$.metalnessMapUv?"#define METALNESSMAP_UV "+$.metalnessMapUv:"",$.roughnessMapUv?"#define ROUGHNESSMAP_UV "+$.roughnessMapUv:"",$.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+$.anisotropyMapUv:"",$.clearcoatMapUv?"#define CLEARCOATMAP_UV "+$.clearcoatMapUv:"",$.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+$.clearcoatNormalMapUv:"",$.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+$.clearcoatRoughnessMapUv:"",$.diffuseRoughnessMapUv?"#define DIFFUSE_ROUGHNESSMAP_UV "+$.diffuseRoughnessMapUv:"",$.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+$.iridescenceMapUv:"",$.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+$.iridescenceThicknessMapUv:"",$.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+$.sheenColorMapUv:"",$.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+$.sheenRoughnessMapUv:"",$.specularMapUv?"#define SPECULARMAP_UV "+$.specularMapUv:"",$.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+$.specularColorMapUv:"",$.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+$.specularIntensityMapUv:"",$.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+$.transmissionMapUv:"",$.thicknessMapUv?"#define THICKNESSMAP_UV "+$.thicknessMapUv:"",$.vertexTangents&&$.flatShading===!1?"#define USE_TANGENT":"",$.vertexNormals?"#define HAS_NORMAL":"",$.vertexColors?"#define USE_COLOR":"",$.vertexAlphas?"#define USE_COLOR_ALPHA":"",$.vertexUv1s?"#define USE_UV1":"",$.vertexUv2s?"#define USE_UV2":"",$.vertexUv3s?"#define USE_UV3":"",$.pointsUvs?"#define USE_POINTS_UV":"",$.flatShading?"#define FLAT_SHADED":"",$.skinning?"#define USE_SKINNING":"",$.morphTargets?"#define USE_MORPHTARGETS":"",$.morphNormals&&$.flatShading===!1?"#define USE_MORPHNORMALS":"",$.morphColors?"#define USE_MORPHCOLORS":"",$.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+$.morphTextureStride:"",$.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+$.morphTargetsCount:"",$.doubleSided?"#define DOUBLE_SIDED":"",$.flipSided?"#define FLIP_SIDED":"",$.shadowMapEnabled?"#define USE_SHADOWMAP":"",$.shadowMapEnabled?"#define "+Y:"",$.sizeAttenuation?"#define USE_SIZEATTENUATION":"",$.numLightProbes>0?"#define USE_LIGHT_PROBES":"",$.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",$.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","\tattribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","\tattribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","\tuniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","\tattribute vec2 uv1;","#endif","#ifdef USE_UV2","\tattribute vec2 uv2;","#endif","#ifdef USE_UV3","\tattribute vec2 uv3;","#endif","#ifdef USE_TANGENT","\tattribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","\tattribute vec4 color;","#elif defined( USE_COLOR )","\tattribute vec3 color;","#endif","#ifdef USE_SKINNING","\tattribute vec4 skinIndex;","\tattribute vec4 skinWeight;","#endif",`
`].filter(H6).join(`
`),q=[OX($),"#define SHADER_TYPE "+$.shaderType,"#define SHADER_NAME "+$.shaderName,F,$.useFog&&$.fog?"#define USE_FOG":"",$.useFog&&$.fogExp2?"#define FOG_EXP2":"",$.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",$.map?"#define USE_MAP":"",$.matcap?"#define USE_MATCAP":"",$.envMap?"#define USE_ENVMAP":"",$.envMap?"#define "+U:"",$.envMap?"#define "+G:"",$.envMap?"#define "+E:"",$.envMapPMREM?"#define ENVMAP_MAX_LOD "+$.envMapMaxLod+".0":"",$.envMapPMREM?"#define ENVMAP_SIZE "+$.envMapSize+".0":"",$.lightMap?"#define USE_LIGHTMAP":"",$.aoMap?"#define USE_AOMAP":"",$.bumpMap?"#define USE_BUMPMAP":"",$.normalMap?"#define USE_NORMALMAP":"",$.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",$.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",$.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",$.emissiveMap?"#define USE_EMISSIVEMAP":"",$.anisotropy?"#define USE_ANISOTROPY":"",$.anisotropyMap?"#define USE_ANISOTROPYMAP":"",$.clearcoat?"#define USE_CLEARCOAT":"",$.clearcoatMap?"#define USE_CLEARCOATMAP":"",$.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",$.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",$.diffuseRoughness?"#define USE_DIFFUSE_ROUGHNESS":"",$.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",$.dispersion?"#define USE_DISPERSION":"",$.retroreflection?"#define USE_RETROREFLECTION":"",$.iridescence?"#define USE_IRIDESCENCE":"",$.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",$.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",$.specularMap?"#define USE_SPECULARMAP":"",$.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",$.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",$.roughnessMap?"#define USE_ROUGHNESSMAP":"",$.metalnessMap?"#define USE_METALNESSMAP":"",$.alphaMap?"#define USE_ALPHAMAP":"",$.alphaTest?"#define USE_ALPHATEST":"",$.alphaHash?"#define USE_ALPHAHASH":"",$.sheen?"#define USE_SHEEN":"",$.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",$.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",$.transmission?"#define USE_TRANSMISSION":"",$.transmissionMap?"#define USE_TRANSMISSIONMAP":"",$.thicknessMap?"#define USE_THICKNESSMAP":"",$.vertexTangents&&$.flatShading===!1?"#define USE_TANGENT":"",$.vertexColors||$.instancingColor?"#define USE_COLOR":"",$.vertexAlphas||$.batchingColor?"#define USE_COLOR_ALPHA":"",$.vertexUv1s?"#define USE_UV1":"",$.vertexUv2s?"#define USE_UV2":"",$.vertexUv3s?"#define USE_UV3":"",$.pointsUvs?"#define USE_POINTS_UV":"",$.gradientMap?"#define USE_GRADIENTMAP":"",$.flatShading?"#define FLAT_SHADED":"",$.doubleSided?"#define DOUBLE_SIDED":"",$.flipSided?"#define FLIP_SIDED":"",$.shadowMapEnabled?"#define USE_SHADOWMAP":"",$.shadowMapEnabled?"#define "+Y:"",$.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",$.numLightProbes>0?"#define USE_LIGHT_PROBES":"",$.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",$.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",$.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",$.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",$.toneMapping!==W8?"#define TONE_MAPPING":"",$.toneMapping!==W8?p0.tonemapping_pars_fragment:"",$.toneMapping!==W8?cE("toneMapping",$.toneMapping):"",$.dithering?"#define DITHERING":"",$.opaque?"#define OPAQUE":"",p0.colorspace_pars_fragment,dE("linearToOutputTexel",$.outputColorSpace),nE(),$.useDepthPacking?"#define DEPTH_PACKING "+$.depthPacking:"",`
`].filter(H6).join(`
`);if(X=wZ(X),X=NX(X,$),X=qX(X,$),H=wZ(H),H=NX(H,$),H=qX(H,$),X=FX(X),H=FX(H),$.isRawShaderMaterial!==!0)O=`#version 300 es
`,V=[N,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+V,q=["#define varying in",$.glslVersion===$Z?"":"layout(location = 0) out highp vec4 pc_fragColor;",$.glslVersion===$Z?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+q;let z=O+V+X,_=O+q+H,k=UX(W,W.VERTEX_SHADER,z),C=UX(W,W.FRAGMENT_SHADER,_);if(W.attachShader(L,k),W.attachShader(L,C),$.index0AttributeName!==void 0)W.bindAttribLocation(L,0,$.index0AttributeName);else if($.hasPositionAttribute===!0)W.bindAttribLocation(L,0,"position");W.linkProgram(L);function w(p){if(J.debug.checkShaderErrors){let A=W.getProgramInfoLog(L)||"",g=W.getShaderInfoLog(k)||"",i=W.getShaderInfoLog(C)||"",P=A.trim(),c=g.trim(),a=i.trim(),x=!0,K0=!0;if(W.getProgramParameter(L,W.LINK_STATUS)===!1)if(x=!1,typeof J.debug.onShaderError==="function")J.debug.onShaderError(W,L,k,C);else{let u=EX(W,k,"vertex"),t=EX(W,C,"fragment");j0("WebGLProgram: Shader Error "+W.getError()+" - VALIDATE_STATUS "+W.getProgramParameter(L,W.VALIDATE_STATUS)+`

Material Name: `+p.name+`
Material Type: `+p.type+`

Program Info Log: `+P+`
`+u+`
`+t)}else if(P!=="")C0("WebGLProgram: Program Info Log:",P);else if(c===""||a==="")K0=!1;if(K0)p.diagnostics={runnable:x,programLog:P,vertexShader:{log:c,prefix:V},fragmentShader:{log:a,prefix:q}}}W.deleteShader(k),W.deleteShader(C),R=new Y6(W,L),B=oE(W,L)}let R;this.getUniforms=function(){if(R===void 0)w(this);return R};let B;this.getAttributes=function(){if(B===void 0)w(this);return B};let T=$.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){if(T===!1)T=W.getProgramParameter(L,gE);return T},this.destroy=function(){Z.releaseStatesOfProgram(this),W.deleteProgram(L),this.program=void 0},this.type=$.shaderType,this.name=$.shaderName,this.id=pE++,this.cacheKey=Q,this.usedTimes=1,this.program=L,this.vertexShader=k,this.fragmentShader=C,this}var HN=0;class vX{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(J,Q,$){let Z=this._getShaderCacheForMaterial(J);if(Z.has(Q)===!1)Z.add(Q),Q.usedTimes++;if(Z.has($)===!1)Z.add($),$.usedTimes++;return this}remove(J){let Q=this.materialCache.get(J);for(let $ of Q)if($.usedTimes--,$.usedTimes===0)this.shaderCache.delete($.code);return this.materialCache.delete(J),this}getVertexShaderStage(J){return this._getShaderStage(J.vertexShader)}getFragmentShaderStage(J){return this._getShaderStage(J.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(J){let Q=this.materialCache,$=Q.get(J);if($===void 0)$=new Set,Q.set(J,$);return $}_getShaderStage(J){let Q=this.shaderCache,$=Q.get(J);if($===void 0)$=new yX(J),Q.set(J,$);return $}}class yX{constructor(J){this.id=HN++,this.code=J,this.usedTimes=0}}function YN(J){return J===I9||J===JQ||J===QQ}function UN(J,Q,$,Z,W,K){let X=new KQ,H=new vX,Y=new Set,U=[],G=new Map,E=Z.logarithmicDepthBuffer,N={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function F(R){if(Y.add(R),R===0)return"uv";return`uv${R}`}function L(R,B,T,p,A,g){let i=p.fog,P=A.geometry,c=R.isMeshStandardMaterial||R.isMeshLambertMaterial||R.isMeshPhongMaterial?p.environment:null,a=R.isMeshStandardMaterial||R.isMeshLambertMaterial&&!R.envMap||R.isMeshPhongMaterial&&!R.envMap,x=Q.get(R.envMap||c,a),K0=N[R.type],u=Z.precision;if(R.precision!==null){if(u=Z.getMaxPrecision(R.precision),u!==R.precision)C0("WebGLProgram.getParameters:",R.precision,"not supported, using",u,"instead.")}let t=P.morphAttributes.position||P.morphAttributes.normal||P.morphAttributes.color,$0=t!==void 0?t.length:0,z0=0;if(P.morphAttributes.position!==void 0)z0=1;if(P.morphAttributes.normal!==void 0)z0=2;if(P.morphAttributes.color!==void 0)z0=3;let o,Q0,k0,A0;if(K0){let F0=I8[K0];o=F0.vertexShader,Q0=F0.fragmentShader}else{o=R.vertexShader,Q0=R.fragmentShader;let F0=H.getVertexShaderStage(R),QJ=H.getFragmentShaderStage(R);H.update(R,F0,QJ),k0=F0.id,A0=QJ.id}let T0=J.getRenderTarget(),B0=J.state.buffers.depth.getReversed(),t0=A.isInstancedMesh===!0,l0=A.isBatchedMesh===!0,b0=!!R.map,XJ=!!R.matcap,n0=!!x,qJ=n0&&x.isPMREMTexture===!0,RJ=!!R.aoMap,lJ=!!R.lightMap,oJ=!!R.bumpMap&&R.wireframe===!1,LJ=!!R.normalMap,TJ=!!R.displacementMap,dJ=!!R.emissiveMap,uJ=!!R.metalnessMap,G8=!!R.roughnessMap,y=R.anisotropy>0,E8=R.clearcoat>0,JJ=R.diffuseRoughness>0,zJ=R.dispersion>0,E0=R.retroreflectivity>0,ZJ=R.iridescence>0,S0=R.sheen>0,h0=R.transmission>0,SJ=y&&!!R.anisotropyMap,I=E8&&!!R.clearcoatMap,D=E8&&!!R.clearcoatNormalMap,h=E8&&!!R.clearcoatRoughnessMap,e=JJ&&!!R.diffuseRoughnessMap,r=ZJ&&!!R.iridescenceMap,W0=ZJ&&!!R.iridescenceThicknessMap,Y0=S0&&!!R.sheenColorMap,l=S0&&!!R.sheenRoughnessMap,s=!!R.specularMap,X0=!!R.specularColorMap,S=!!R.specularIntensityMap,n=h0&&!!R.transmissionMap,d=h0&&!!R.thicknessMap,J0=!!R.gradientMap,Z0=!!R.alphaMap,G0=R.alphaTest>0,w0=!!R.alphaHash,I0=!!R.extensions,q0=W8;if(R.toneMapped){if(T0===null||T0.isXRRenderTarget===!0)q0=J.toneMapping}let P0=qJ?x.isCompressedCubeTexture?x.image[0].mipmaps:x.mipmaps:null,x0={shaderID:K0,shaderType:R.type,shaderName:R.name,vertexShader:o,fragmentShader:Q0,defines:R.defines,customVertexShaderID:k0,customFragmentShaderID:A0,isRawShaderMaterial:R.isRawShaderMaterial===!0,glslVersion:R.glslVersion,precision:u,batching:l0,batchingColor:l0&&A._colorsTexture!==null,instancing:t0,instancingColor:t0&&A.instanceColor!==null,instancingMorph:t0&&A.morphTexture!==null,outputColorSpace:T0===null?J.outputColorSpace:T0.isXRRenderTarget===!0?T0.texture.colorSpace:g0.workingColorSpace,alphaToCoverage:!!R.alphaToCoverage,map:b0,matcap:XJ,envMap:n0,envMapMode:n0&&x.mapping,envMapPMREM:qJ,envMapMaxLod:qJ?P0.length-1:null,envMapSize:qJ?P0[0].width:null,aoMap:RJ,lightMap:lJ,bumpMap:oJ,normalMap:LJ,displacementMap:TJ,emissiveMap:dJ,normalMapObjectSpace:LJ&&R.normalMapType===vK,normalMapTangentSpace:LJ&&R.normalMapType===r$,packedNormalMap:LJ&&R.normalMapType===r$&&YN(R.normalMap.format),metalnessMap:uJ,roughnessMap:G8,anisotropy:y,anisotropyMap:SJ,clearcoat:E8,clearcoatMap:I,clearcoatNormalMap:D,clearcoatRoughnessMap:h,diffuseRoughness:JJ,diffuseRoughnessMap:e,dispersion:zJ,retroreflection:E0,iridescence:ZJ,iridescenceMap:r,iridescenceThicknessMap:W0,sheen:S0,sheenColorMap:Y0,sheenRoughnessMap:l,specularMap:s,specularColorMap:X0,specularIntensityMap:S,transmission:h0,transmissionMap:n,thicknessMap:d,gradientMap:J0,opaque:R.transparent===!1&&R.blending===B9&&R.alphaToCoverage===!1,alphaMap:Z0,alphaTest:G0,alphaHash:w0,combine:R.combine,mapUv:b0&&F(R.map.channel),aoMapUv:RJ&&F(R.aoMap.channel),lightMapUv:lJ&&F(R.lightMap.channel),bumpMapUv:oJ&&F(R.bumpMap.channel),normalMapUv:LJ&&F(R.normalMap.channel),displacementMapUv:TJ&&F(R.displacementMap.channel),emissiveMapUv:dJ&&F(R.emissiveMap.channel),metalnessMapUv:uJ&&F(R.metalnessMap.channel),roughnessMapUv:G8&&F(R.roughnessMap.channel),anisotropyMapUv:SJ&&F(R.anisotropyMap.channel),clearcoatMapUv:I&&F(R.clearcoatMap.channel),clearcoatNormalMapUv:D&&F(R.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:h&&F(R.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:e&&F(R.diffuseRoughnessMap.channel),iridescenceMapUv:r&&F(R.iridescenceMap.channel),iridescenceThicknessMapUv:W0&&F(R.iridescenceThicknessMap.channel),sheenColorMapUv:Y0&&F(R.sheenColorMap.channel),sheenRoughnessMapUv:l&&F(R.sheenRoughnessMap.channel),specularMapUv:s&&F(R.specularMap.channel),specularColorMapUv:X0&&F(R.specularColorMap.channel),specularIntensityMapUv:S&&F(R.specularIntensityMap.channel),transmissionMapUv:n&&F(R.transmissionMap.channel),thicknessMapUv:d&&F(R.thicknessMap.channel),alphaMapUv:Z0&&F(R.alphaMap.channel),vertexTangents:!!P.attributes.tangent&&(LJ||y),vertexNormals:!!P.attributes.normal,vertexColors:R.vertexColors,vertexAlphas:R.vertexColors===!0&&!!P.attributes.color&&P.attributes.color.itemSize===4,pointsUvs:A.isPoints===!0&&!!P.attributes.uv&&(b0||Z0),fog:!!i,useFog:R.fog===!0,fogExp2:!!i&&i.isFogExp2,flatShading:R.wireframe===!1&&(R.flatShading===!0||P.attributes.normal===void 0&&LJ===!1&&(R.isMeshLambertMaterial||R.isMeshPhongMaterial||R.isMeshStandardMaterial||R.isMeshPhysicalMaterial)),sizeAttenuation:R.sizeAttenuation===!0,logarithmicDepthBuffer:E,reversedDepthBuffer:B0,skinning:A.isSkinnedMesh===!0,hasPositionAttribute:P.attributes.position!==void 0,morphTargets:P.morphAttributes.position!==void 0,morphNormals:P.morphAttributes.normal!==void 0,morphColors:P.morphAttributes.color!==void 0,morphTargetsCount:$0,morphTextureStride:z0,numSunLights:B.sun.length,numDirLights:B.directional.length,numPointLights:B.point.length,numSpotLights:B.spot.length,numSpotLightMaps:B.spotLightMap.length,numRectAreaLights:B.rectArea.length,numHemiLights:B.hemi.length,numSunLightShadows:B.sunShadowMap.length,numDirLightShadows:B.directionalShadowMap.length,numPointLightShadows:B.pointShadowMap.length,numSpotLightShadows:B.spotShadowMap.length,numSpotLightShadowsWithMaps:B.numSpotLightShadowsWithMaps,numLightProbes:B.numLightProbes,numLightProbeGrids:g.filter((F0)=>F0.texture!==null).length,numClippingPlanes:K.numPlanes,numClipIntersection:K.numIntersection,dithering:R.dithering,shadowMapEnabled:J.shadowMap.enabled&&T.length>0,shadowMapType:J.shadowMap.type,toneMapping:q0,decodeVideoTexture:b0&&R.map.isVideoTexture===!0&&g0.getTransfer(R.map.colorSpace)===e0,decodeVideoTextureEmissive:dJ&&R.emissiveMap.isVideoTexture===!0&&g0.getTransfer(R.emissiveMap.colorSpace)===e0,premultipliedAlpha:R.premultipliedAlpha,doubleSided:R.side===nJ,flipSided:R.side===cJ,useDepthPacking:R.depthPacking>=0,depthPacking:R.depthPacking||0,index0AttributeName:R.index0AttributeName,extensionClipCullDistance:I0&&R.extensions.clipCullDistance===!0&&$.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(I0&&R.extensions.multiDraw===!0||l0)&&$.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:$.has("KHR_parallel_shader_compile"),customProgramCacheKey:R.customProgramCacheKey()};return x0.vertexUv1s=Y.has(1),x0.vertexUv2s=Y.has(2),x0.vertexUv3s=Y.has(3),Y.clear(),x0}function V(R){let B=[];if(R.shaderID)B.push(R.shaderID);else B.push(R.customVertexShaderID),B.push(R.customFragmentShaderID);if(R.defines!==void 0)for(let T in R.defines)B.push(T),B.push(R.defines[T]);if(R.isRawShaderMaterial===!1)q(B,R),O(B,R),B.push(J.outputColorSpace);return B.push(R.customProgramCacheKey),B.join()}function q(R,B){R.push(B.precision),R.push(B.outputColorSpace),R.push(B.envMapMode),R.push(B.envMapPMREM),R.push(B.envMapMaxLod),R.push(B.envMapSize),R.push(B.mapUv),R.push(B.alphaMapUv),R.push(B.lightMapUv),R.push(B.aoMapUv),R.push(B.bumpMapUv),R.push(B.normalMapUv),R.push(B.displacementMapUv),R.push(B.emissiveMapUv),R.push(B.metalnessMapUv),R.push(B.roughnessMapUv),R.push(B.anisotropyMapUv),R.push(B.clearcoatMapUv),R.push(B.clearcoatNormalMapUv),R.push(B.clearcoatRoughnessMapUv),R.push(B.diffuseRoughnessMapUv),R.push(B.iridescenceMapUv),R.push(B.iridescenceThicknessMapUv),R.push(B.sheenColorMapUv),R.push(B.sheenRoughnessMapUv),R.push(B.specularMapUv),R.push(B.specularColorMapUv),R.push(B.specularIntensityMapUv),R.push(B.transmissionMapUv),R.push(B.thicknessMapUv),R.push(B.combine),R.push(B.fogExp2),R.push(B.sizeAttenuation),R.push(B.morphTargetsCount),R.push(B.numSunLights),R.push(B.numDirLights),R.push(B.numPointLights),R.push(B.numSpotLights),R.push(B.numSpotLightMaps),R.push(B.numHemiLights),R.push(B.numRectAreaLights),R.push(B.numSunLightShadows),R.push(B.numDirLightShadows),R.push(B.numPointLightShadows),R.push(B.numSpotLightShadows),R.push(B.numSpotLightShadowsWithMaps),R.push(B.numLightProbes),R.push(B.numLightProbeGrids),R.push(B.shadowMapType),R.push(B.toneMapping),R.push(B.numClippingPlanes),R.push(B.numClipIntersection),R.push(B.depthPacking)}function O(R,B){if(X.disableAll(),B.instancing)X.enable(0);if(B.instancingColor)X.enable(1);if(B.instancingMorph)X.enable(2);if(B.matcap)X.enable(3);if(B.envMap)X.enable(4);if(B.normalMapObjectSpace)X.enable(5);if(B.normalMapTangentSpace)X.enable(6);if(B.clearcoat)X.enable(7);if(B.iridescence)X.enable(8);if(B.alphaTest)X.enable(9);if(B.vertexColors)X.enable(10);if(B.vertexAlphas)X.enable(11);if(B.vertexUv1s)X.enable(12);if(B.vertexUv2s)X.enable(13);if(B.vertexUv3s)X.enable(14);if(B.vertexTangents)X.enable(15);if(B.anisotropy)X.enable(16);if(B.alphaHash)X.enable(17);if(B.batching)X.enable(18);if(B.dispersion)X.enable(19);if(B.retroreflection)X.enable(24);if(B.diffuseRoughness)X.enable(25);if(B.batchingColor)X.enable(20);if(B.gradientMap)X.enable(21);if(B.packedNormalMap)X.enable(22);if(B.vertexNormals)X.enable(23);if(R.push(X.mask),X.disableAll(),B.fog)X.enable(0);if(B.useFog)X.enable(1);if(B.flatShading)X.enable(2);if(B.logarithmicDepthBuffer)X.enable(3);if(B.reversedDepthBuffer)X.enable(4);if(B.skinning)X.enable(5);if(B.morphTargets)X.enable(6);if(B.morphNormals)X.enable(7);if(B.morphColors)X.enable(8);if(B.premultipliedAlpha)X.enable(9);if(B.shadowMapEnabled)X.enable(10);if(B.doubleSided)X.enable(11);if(B.flipSided)X.enable(12);if(B.useDepthPacking)X.enable(13);if(B.dithering)X.enable(14);if(B.transmission)X.enable(15);if(B.sheen)X.enable(16);if(B.opaque)X.enable(17);if(B.pointsUvs)X.enable(18);if(B.decodeVideoTexture)X.enable(19);if(B.decodeVideoTextureEmissive)X.enable(20);if(B.alphaToCoverage)X.enable(21);if(B.numLightProbeGrids>0)X.enable(22);if(B.hasPositionAttribute)X.enable(23);R.push(X.mask)}function z(R){let B=N[R.type],T;if(B){let p=I8[B];T=V8.clone(p.uniforms)}else T=R.uniforms;return T}function _(R,B){let T=G.get(B);if(T!==void 0)++T.usedTimes;else T=new XN(J,B,R,W),U.push(T),G.set(B,T);return T}function k(R){if(--R.usedTimes===0){let B=U.indexOf(R);U[B]=U[U.length-1],U.pop(),G.delete(R.cacheKey),R.destroy()}}function C(R){H.remove(R)}function w(){H.dispose()}return{getParameters:L,getProgramCacheKey:V,getUniforms:z,acquireProgram:_,releaseProgram:k,releaseShaderCache:C,programs:U,dispose:w}}function GN(){let J=new WeakMap;function Q(X){return J.has(X)}function $(X){let H=J.get(X);if(H===void 0)H={},J.set(X,H);return H}function Z(X){J.delete(X)}function W(X,H,Y){J.get(X)[H]=Y}function K(){J=new WeakMap}return{has:Q,get:$,remove:Z,update:W,dispose:K}}function EN(J,Q){if(J.groupOrder!==Q.groupOrder)return J.groupOrder-Q.groupOrder;else if(J.renderOrder!==Q.renderOrder)return J.renderOrder-Q.renderOrder;else if(J.material.id!==Q.material.id)return J.material.id-Q.material.id;else if(J.materialVariant!==Q.materialVariant)return J.materialVariant-Q.materialVariant;else if(J.z!==Q.z)return J.z-Q.z;else return J.id-Q.id}function RX(J,Q){if(J.groupOrder!==Q.groupOrder)return J.groupOrder-Q.groupOrder;else if(J.renderOrder!==Q.renderOrder)return J.renderOrder-Q.renderOrder;else if(J.z!==Q.z)return Q.z-J.z;else return J.id-Q.id}function LX(){let J=[],Q=0,$=[],Z=[],W=[];function K(){Q=0,$.length=0,Z.length=0,W.length=0}function X(N){let F=0;if(N.isInstancedMesh)F+=2;if(N.isSkinnedMesh)F+=1;return F}function H(N,F,L,V,q,O){let z=J[Q];if(z===void 0)z={id:N.id,object:N,geometry:F,material:L,materialVariant:X(N),groupOrder:V,renderOrder:N.renderOrder,z:q,group:O},J[Q]=z;else z.id=N.id,z.object=N,z.geometry=F,z.material=L,z.materialVariant=X(N),z.groupOrder=V,z.renderOrder=N.renderOrder,z.z=q,z.group=O;return Q++,z}function Y(N,F,L,V,q,O,z){if(z.reversedDepth===!0)q=-q;let _=H(N,F,L,V,q,O);if(L.transmission>0)Z.push(_);else if(L.transparent===!0)W.push(_);else $.push(_)}function U(N,F,L,V,q,O){let z=H(N,F,L,V,q,O);if(L.transmission>0)Z.unshift(z);else if(L.transparent===!0)W.unshift(z);else $.unshift(z)}function G(N,F){if($.length>1)$.sort(N||EN);if(Z.length>1)Z.sort(F||RX);if(W.length>1)W.sort(F||RX)}function E(){for(let N=Q,F=J.length;N<F;N++){let L=J[N];if(L.id===null)break;L.id=null,L.object=null,L.geometry=null,L.material=null,L.group=null}}return{opaque:$,transmissive:Z,transparent:W,init:K,push:Y,unshift:U,finish:E,sort:G}}function NN(){let J=new WeakMap;function Q(Z,W){let K=J.get(Z),X;if(K===void 0)X=new LX,J.set(Z,[X]);else if(W>=K.length)X=new LX,K.push(X);else X=K[W];return X}function $(){J=new WeakMap}return{get:Q,dispose:$}}function qN(){let J={};return{get:function(Q){if(J[Q.id]!==void 0)return J[Q.id];let $;switch(Q.type){case"SunLight":case"DirectionalLight":$={direction:new v,color:new R0};break;case"SpotLight":$={position:new v,direction:new v,color:new R0,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":$={position:new v,color:new R0,distance:0,decay:0};break;case"HemisphereLight":$={direction:new v,skyColor:new R0,groundColor:new R0};break;case"RectAreaLight":$={color:new R0,position:new v,halfWidth:new v,halfHeight:new v};break}return J[Q.id]=$,$}}}function FN(){let J={};return{get:function(Q){if(J[Q.id]!==void 0)return J[Q.id];let $;switch(Q.type){case"SunLight":case"DirectionalLight":$={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new L0};break;case"SpotLight":$={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new L0};break;case"PointLight":$={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new L0,shadowCameraNear:1,shadowCameraFar:1000};break}return J[Q.id]=$,$}}}var ON=0;function RN(J,Q){return(Q.castShadow?2:0)-(J.castShadow?2:0)+(Q.map?1:0)-(J.map?1:0)}function LN(J){let Q=new qN,$=FN(),Z={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let U=0;U<9;U++)Z.probe.push(new v);let W=new v,K=new v0,X=new v0;function H(U){let G=0,E=0,N=0;for(let g=0;g<9;g++)Z.probe[g].set(0,0,0);let F=0,L=0,V=0,q=0,O=0,z=0,_=0,k=0,C=0,w=0,R=0,B=0,T=0,p=0;U.sort(RN);for(let g=0,i=U.length;g<i;g++){let P=U[g],c=P.color,a=P.intensity,x=P.distance,K0=null;if(P.shadow&&P.shadow.map)if(P.shadow.map.texture.format===I9)K0=P.shadow.map.texture;else K0=P.shadow.map.depthTexture||P.shadow.map.texture;if(P.isAmbientLight)G+=c.r*a,E+=c.g*a,N+=c.b*a;else if(P.isLightProbe){for(let u=0;u<9;u++)Z.probe[u].addScaledVector(P.sh.coefficients[u],a);p++}else if(P.isSunLight){let u=Q.get(P);if(u.color.copy(P.color).multiplyScalar(P.intensity),P.castShadow){let t=P.shadow,$0=$.get(P);$0.shadowIntensity=t.intensity,$0.shadowBias=t.bias,$0.shadowNormalBias=t.normalBias,$0.shadowRadius=t.radius,$0.shadowMapSize.copy(t.mapSize).multiply(t.getFrameExtents()),Z.sunShadow[L]=$0,Z.sunShadowMap[L]=K0;let z0=t.getViewportCount();for(let o=0;o<z0;o++)Z.sunShadowMatrix[V+o]=t.getMatrix(o),Z.sunShadowCascade[V+o]=t._cascadeData[o];V+=z0,L++}Z.sun[F]=u,F++}else if(P.isDirectionalLight){let u=Q.get(P);if(u.color.copy(P.color).multiplyScalar(P.intensity),P.castShadow){let t=P.shadow,$0=$.get(P);$0.shadowIntensity=t.intensity,$0.shadowBias=t.bias,$0.shadowNormalBias=t.normalBias,$0.shadowRadius=t.radius,$0.shadowMapSize=t.mapSize,Z.directionalShadow[q]=$0,Z.directionalShadowMap[q]=K0,Z.directionalShadowMatrix[q]=P.shadow.matrix,C++}Z.directional[q]=u,q++}else if(P.isSpotLight){let u=Q.get(P);u.position.setFromMatrixPosition(P.matrixWorld),u.color.copy(c).multiplyScalar(a),u.distance=x,u.coneCos=Math.cos(P.angle),u.penumbraCos=Math.cos(P.angle*(1-P.penumbra)),u.decay=P.decay,Z.spot[z]=u;let t=P.shadow;if(P.map){if(Z.spotLightMap[B]=P.map,B++,t.updateMatrices(P),P.castShadow)T++}if(Z.spotLightMatrix[z]=t.matrix,P.castShadow){let $0=$.get(P);$0.shadowIntensity=t.intensity,$0.shadowBias=t.bias,$0.shadowNormalBias=t.normalBias,$0.shadowRadius=t.radius,$0.shadowMapSize=t.mapSize,Z.spotShadow[z]=$0,Z.spotShadowMap[z]=K0,R++}z++}else if(P.isRectAreaLight){let u=Q.get(P);u.color.copy(c).multiplyScalar(a),u.halfWidth.set(P.width*0.5,0,0),u.halfHeight.set(0,P.height*0.5,0),Z.rectArea[_]=u,_++}else if(P.isPointLight){let u=Q.get(P);if(u.color.copy(P.color).multiplyScalar(P.intensity),u.distance=P.distance,u.decay=P.decay,P.castShadow){let t=P.shadow,$0=$.get(P);$0.shadowIntensity=t.intensity,$0.shadowBias=t.bias,$0.shadowNormalBias=t.normalBias,$0.shadowRadius=t.radius,$0.shadowMapSize=t.mapSize,$0.shadowCameraNear=t.camera.near,$0.shadowCameraFar=t.camera.far,Z.pointShadow[O]=$0,Z.pointShadowMap[O]=K0,Z.pointShadowMatrix[O]=P.shadow.matrix,w++}Z.point[O]=u,O++}else if(P.isHemisphereLight){let u=Q.get(P);u.skyColor.copy(P.color).multiplyScalar(a),u.groundColor.copy(P.groundColor).multiplyScalar(a),Z.hemi[k]=u,k++}}if(_>0)if(J.has("OES_texture_float_linear")===!0)Z.rectAreaLTC1=N0.LTC_FLOAT_1,Z.rectAreaLTC2=N0.LTC_FLOAT_2;else Z.rectAreaLTC1=N0.LTC_HALF_1,Z.rectAreaLTC2=N0.LTC_HALF_2;Z.ambient[0]=G,Z.ambient[1]=E,Z.ambient[2]=N;let A=Z.hash;if(A.sunLength!==F||A.directionalLength!==q||A.pointLength!==O||A.spotLength!==z||A.rectAreaLength!==_||A.hemiLength!==k||A.numSunShadows!==L||A.numDirectionalShadows!==C||A.numPointShadows!==w||A.numSpotShadows!==R||A.numSpotMaps!==B||A.numLightProbes!==p)Z.sun.length=F,Z.directional.length=q,Z.spot.length=z,Z.rectArea.length=_,Z.point.length=O,Z.hemi.length=k,Z.sunShadow.length=L,Z.sunShadowMap.length=L,Z.sunShadowMatrix.length=V,Z.sunShadowCascade.length=V,Z.directionalShadow.length=C,Z.directionalShadowMap.length=C,Z.directionalShadowMatrix.length=C,Z.pointShadow.length=w,Z.pointShadowMap.length=w,Z.pointShadowMatrix.length=w,Z.spotShadow.length=R,Z.spotShadowMap.length=R,Z.spotLightMatrix.length=R+B-T,Z.spotLightMap.length=B,Z.numSpotLightShadowsWithMaps=T,Z.numLightProbes=p,A.sunLength=F,A.directionalLength=q,A.pointLength=O,A.spotLength=z,A.rectAreaLength=_,A.hemiLength=k,A.numSunShadows=L,A.numDirectionalShadows=C,A.numPointShadows=w,A.numSpotShadows=R,A.numSpotMaps=B,A.numLightProbes=p,Z.version=ON++}function Y(U,G){let E=0,N=0,F=0,L=0,V=0,q=0,O=G.matrixWorldInverse;for(let z=0,_=U.length;z<_;z++){let k=U[z];if(k.isSunLight){let C=Z.sun[E];C.direction.setFromMatrixPosition(k.matrixWorld),C.direction.transformDirection(O),E++}else if(k.isDirectionalLight){let C=Z.directional[N];C.direction.setFromMatrixPosition(k.matrixWorld),W.setFromMatrixPosition(k.target.matrixWorld),C.direction.sub(W),C.direction.transformDirection(O),N++}else if(k.isSpotLight){let C=Z.spot[L];C.position.setFromMatrixPosition(k.matrixWorld),C.position.applyMatrix4(O),C.direction.setFromMatrixPosition(k.matrixWorld),W.setFromMatrixPosition(k.target.matrixWorld),C.direction.sub(W),C.direction.transformDirection(O),L++}else if(k.isRectAreaLight){let C=Z.rectArea[V];C.position.setFromMatrixPosition(k.matrixWorld),C.position.applyMatrix4(O),X.identity(),K.copy(k.matrixWorld),K.premultiply(O),X.extractRotation(K),C.halfWidth.set(k.width*0.5,0,0),C.halfHeight.set(0,k.height*0.5,0),C.halfWidth.applyMatrix4(X),C.halfHeight.applyMatrix4(X),V++}else if(k.isPointLight){let C=Z.point[F];C.position.setFromMatrixPosition(k.matrixWorld),C.position.applyMatrix4(O),F++}else if(k.isHemisphereLight){let C=Z.hemi[q];C.direction.setFromMatrixPosition(k.matrixWorld),C.direction.transformDirection(O),q++}}}return{setup:H,setupView:Y,state:Z}}function DX(J){let Q=new LN(J),$=[],Z=[],W=[];function K(E){G.camera=E,$.length=0,Z.length=0,W.length=0}function X(E){if(E.isLightProbeGrid)W.push(E);else $.push(E)}function H(E){Z.push(E)}function Y(){Q.setup($),W.sort((E,N)=>E.priority-N.priority||E.id-N.id)}function U(E){Q.setupView($,E)}let G={lightsArray:$,shadowsArray:Z,lightProbeGridArray:W,camera:null,lights:Q,transmissionRenderTarget:{},textureUnits:0};return{init:K,state:G,setupLights:Y,setupLightsView:U,pushLight:X,pushShadow:H}}function DN(J){let Q=new WeakMap;function $(W,K=0){let X=Q.get(W),H;if(X===void 0)H=new DX(J),Q.set(W,[H]);else if(K>=X.length)H=new DX(J),X.push(H);else H=X[K];return H}function Z(){Q=new WeakMap}return{get:$,dispose:Z}}var MN=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,VN=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`,kN=[new v(1,0,0),new v(-1,0,0),new v(0,1,0),new v(0,-1,0),new v(0,0,1),new v(0,0,-1)],BN=[new v(0,-1,0),new v(0,-1,0),new v(0,0,1),new v(0,0,-1),new v(0,-1,0),new v(0,-1,0)],MX=new v0,X6=new v,CZ=new v;function zN(J,Q,$){let Z=new k9,W=new L0,K=new L0,X=new a0,H=new NZ,Y=new qZ,U={},G=$.maxTextureSize,E={[Q9]:cJ,[cJ]:Q9,[nJ]:nJ},N=new NJ({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new L0},radius:{value:4}},vertexShader:MN,fragmentShader:VN}),F=N.clone();F.defines.HORIZONTAL_PASS=1;let L=new EJ;L.setAttribute("position",new OJ(new Float32Array([-1,-1,0.5,3,-1,0.5,-1,3,0.5]),3));let V=new r0(L,N),q=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=h7;let O=this.type;this.render=function(w,R,B){if(q.enabled===!1)return;if(q.autoUpdate===!1&&q.needsUpdate===!1)return;if(w.length===0)return;if(this.type===oW)C0("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=h7;let T=J.getRenderTarget(),p=J.getActiveCubeFace(),A=J.getActiveMipmapLevel(),g=J.state;if(g.setBlending(b8),g.buffers.depth.getReversed()===!0)g.buffers.color.setClear(0,0,0,0);else g.buffers.color.setClear(1,1,1,1);g.buffers.depth.setTest(!0),g.setScissorTest(!1);let i=O!==this.type;if(i)R.traverse(function(P){if(P.material)if(Array.isArray(P.material))P.material.forEach((c)=>c.needsUpdate=!0);else P.material.needsUpdate=!0});for(let P=0,c=w.length;P<c;P++){let a=w[P],x=a.shadow;if(x===void 0){C0("WebGLShadowMap:",a,"has no shadow.");continue}if(x.autoUpdate===!1&&x.needsUpdate===!1)continue;W.copy(x.mapSize);let K0=x.getFrameExtents();if(W.multiply(K0),K.copy(x.mapSize),W.x>G||W.y>G){if(W.x>G)K.x=Math.floor(G/K0.x),W.x=K.x*K0.x,x.mapSize.x=K.x;if(W.y>G)K.y=Math.floor(G/K0.y),W.y=K.y*K0.y,x.mapSize.y=K.y}let u=J.state.buffers.depth.getReversed();if(x.camera._reversedDepth=u,x.map===null||i===!0){if(x.map!==null){if(x.map.depthTexture!==null)x.map.depthTexture.dispose(),x.map.depthTexture=null;x.map.dispose()}if(this.type===J7){if(a.isPointLight){C0("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}x.map=new VJ(W.x,W.y,{format:I9,type:PJ,minFilter:fJ,magFilter:fJ,generateMipmaps:!1}),x.map.texture.name=a.name+".shadowMap",x.map.depthTexture=new W9(W.x,W.y,g8),x.map.depthTexture.name=a.name+".shadowMapDepth",x.map.depthTexture.format=X7,x.map.depthTexture.compareFunction=null,x.map.depthTexture.minFilter=R8,x.map.depthTexture.magFilter=R8}else{if(a.isPointLight)x.map=new TQ(W.x),x.map.depthTexture=new LQ(W.x,$9);else x.map=new VJ(W.x,W.y),x.map.depthTexture=new W9(W.x,W.y,$9);if(x.map.depthTexture.name=a.name+".shadowMap",x.map.depthTexture.format=X7,this.type===h7)x.map.depthTexture.compareFunction=u?JZ:e$,x.map.depthTexture.minFilter=fJ,x.map.depthTexture.magFilter=fJ;else x.map.depthTexture.compareFunction=null,x.map.depthTexture.minFilter=R8,x.map.depthTexture.magFilter=R8}x.camera.updateProjectionMatrix()}if(x.map.isWebGLCubeRenderTarget!==!0&&(x.map.width!==W.x||x.map.height!==W.y))x.map.setSize(W.x,W.y);let t=x.map.isWebGLCubeRenderTarget?6:x.getViewportCount();if(a.isPointLight!==!0)x.updateMatrices(a,B);let $0=(x.camera.layers.mask&4294967294)!==0?x.camera.layers:B.layers;for(let z0=0;z0<t;z0++){let o=x.getCamera(z0);if(a.isPointLight){let{camera:Q0,matrix:k0}=x,A0=a.distance||Q0.far;if(A0!==Q0.far)Q0.far=A0,Q0.updateProjectionMatrix();X6.setFromMatrixPosition(a.matrixWorld),Q0.position.copy(X6),CZ.copy(Q0.position),CZ.add(kN[z0]),Q0.up.copy(BN[z0]),Q0.lookAt(CZ),Q0.updateMatrixWorld(),k0.makeTranslation(-X6.x,-X6.y,-X6.z),MX.multiplyMatrices(Q0.projectionMatrix,Q0.matrixWorldInverse),x._frustum.setFromProjectionMatrix(MX,Q0.coordinateSystem,Q0.reversedDepth)}if(x.map.isWebGLCubeRenderTarget)J.setRenderTarget(x.map,z0),J.clear();else{if(z0===0)J.setRenderTarget(x.map),J.clear();let Q0=x.getViewport(z0);X.set(K.x*Q0.x,K.y*Q0.y,K.x*Q0.z,K.y*Q0.w),g.viewport(X)}Z=x.getFrustum(z0),k(R,B,o,a,$0,this.type)}if(x.isPointLightShadow!==!0&&this.type===J7)z(x,B);x.needsUpdate=!1}O=this.type,q.needsUpdate=!1,J.setRenderTarget(T,p,A)};function z(w,R){let B=Q.update(V);if(N.defines.VSM_SAMPLES!==w.blurSamples)N.defines.VSM_SAMPLES=w.blurSamples,F.defines.VSM_SAMPLES=w.blurSamples,N.needsUpdate=!0,F.needsUpdate=!0;if(w.mapPass===null)w.mapPass=new VJ(W.x,W.y,{format:I9,type:PJ});else if(w.mapPass.width!==w.map.width||w.mapPass.height!==w.map.height)w.mapPass.setSize(w.map.width,w.map.height);N.uniforms.shadow_pass.value=w.map.depthTexture,N.uniforms.resolution.value.set(w.map.width,w.map.height),N.uniforms.radius.value=w.radius,J.setRenderTarget(w.mapPass),J.clear(),J.renderBufferDirect(R,null,B,N,V,null),F.uniforms.shadow_pass.value=w.mapPass.texture,F.uniforms.resolution.value.set(w.map.width,w.map.height),F.uniforms.radius.value=w.radius,J.setRenderTarget(w.map),J.clear(),J.renderBufferDirect(R,null,B,F,V,null)}function _(w,R,B,T){let p=null,A=B.isPointLight===!0?w.customDistanceMaterial:w.customDepthMaterial;if(A!==void 0)p=A;else if(p=B.isPointLight===!0?Y:H,J.localClippingEnabled&&R.clipShadows===!0&&Array.isArray(R.clippingPlanes)&&R.clippingPlanes.length!==0||R.displacementMap&&R.displacementScale!==0||R.alphaMap&&R.alphaTest>0||R.map&&R.alphaTest>0||R.alphaToCoverage===!0){let g=p.uuid,i=R.uuid,P=U[g];if(P===void 0)P={},U[g]=P;let c=P[i];if(c===void 0)c=p.clone(),P[i]=c,R.addEventListener("dispose",C);p=c}if(p.visible=R.visible,p.wireframe=R.wireframe,T===J7)p.side=R.shadowSide!==null?R.shadowSide:R.side;else p.side=R.shadowSide!==null?R.shadowSide:E[R.side];if(p.alphaMap=R.alphaMap,p.alphaTest=R.alphaToCoverage===!0?0.5:R.alphaTest,p.map=R.map,p.clipShadows=R.clipShadows,p.clippingPlanes=R.clippingPlanes,p.clipIntersection=R.clipIntersection,p.displacementMap=R.displacementMap,p.displacementScale=R.displacementScale,p.displacementBias=R.displacementBias,p.wireframeLinewidth=R.wireframeLinewidth,p.linewidth=R.linewidth,B.isPointLight===!0&&p.isMeshDistanceMaterial===!0){let g=J.properties.get(p);g.light=B}return p}function k(w,R,B,T,p,A){if(w.visible===!1)return;if(w.layers.test(p)&&(w.isMesh||w.isLine||w.isPoints)){if((w.castShadow||w.receiveShadow&&A===J7)&&(!w.frustumCulled||w.intersectsFrustum(Z))){w.modelViewMatrix.multiplyMatrices(B.matrixWorldInverse,w.matrixWorld);let P=Q.update(w),c=w.material;if(Array.isArray(c)){let a=P.groups;for(let x=0,K0=a.length;x<K0;x++){let u=a[x],t=c[u.materialIndex];if(t&&t.visible){let $0=_(w,t,T,A);w.onBeforeShadow(J,w,R,B,P,$0,u),J.renderBufferDirect(B,null,P,$0,w,u),w.onAfterShadow(J,w,R,B,P,$0,u)}}}else if(c.visible){let a=_(w,c,T,A);w.onBeforeShadow(J,w,R,B,P,a,null),J.renderBufferDirect(B,null,P,a,w,null),w.onAfterShadow(J,w,R,B,P,a,null)}}}let i=w.children;for(let P=0,c=i.length;P<c;P++)k(i[P],R,B,T,p,A)}function C(w){w.target.removeEventListener("dispose",C);for(let B in U){let T=U[B],p=w.target.uuid;if(p in T)T[p].dispose(),delete T[p]}}}function _N(J,Q){function $(){let S=!1,n=new a0,d=null,J0=new a0(0,0,0,0);return{setMask:function(Z0){if(d!==Z0&&!S)J.colorMask(Z0,Z0,Z0,Z0),d=Z0},setLocked:function(Z0){S=Z0},setClear:function(Z0,G0,w0,I0,q0){if(q0===!0)Z0*=I0,G0*=I0,w0*=I0;if(n.set(Z0,G0,w0,I0),J0.equals(n)===!1)J.clearColor(Z0,G0,w0,I0),J0.copy(n)},reset:function(){S=!1,d=null,J0.set(-1,0,0,0)}}}function Z(){let S=!1,n=!1,d=null,J0=null,Z0=null;return{setReversed:function(G0){if(n!==G0){let w0=Q.get("EXT_clip_control");if(G0)w0.clipControlEXT(w0.LOWER_LEFT_EXT,w0.ZERO_TO_ONE_EXT);else w0.clipControlEXT(w0.LOWER_LEFT_EXT,w0.NEGATIVE_ONE_TO_ONE_EXT);n=G0;let I0=Z0;Z0=null,this.setClear(I0)}},getReversed:function(){return n},setTest:function(G0){if(G0)B0(J.DEPTH_TEST);else t0(J.DEPTH_TEST)},setMask:function(G0){if(d!==G0&&!S)J.depthMask(G0),d=G0},setFunc:function(G0){if(n)G0=lK[G0];if(J0!==G0){switch(G0){case RK:J.depthFunc(J.NEVER);break;case LK:J.depthFunc(J.ALWAYS);break;case DK:J.depthFunc(J.LESS);break;case N$:J.depthFunc(J.LEQUAL);break;case MK:J.depthFunc(J.EQUAL);break;case VK:J.depthFunc(J.GEQUAL);break;case kK:J.depthFunc(J.GREATER);break;case BK:J.depthFunc(J.NOTEQUAL);break;default:J.depthFunc(J.LEQUAL)}J0=G0}},setLocked:function(G0){S=G0},setClear:function(G0){if(Z0!==G0){if(Z0=G0,n)G0=1-G0;J.clearDepth(G0)}},reset:function(){S=!1,d=null,J0=null,Z0=null,n=!1}}}function W(){let S=!1,n=null,d=null,J0=null,Z0=null,G0=null,w0=null,I0=null,q0=null;return{setTest:function(P0){if(!S)if(P0)B0(J.STENCIL_TEST);else t0(J.STENCIL_TEST)},setMask:function(P0){if(n!==P0&&!S)J.stencilMask(P0),n=P0},setFunc:function(P0,x0,F0){if(d!==P0||J0!==x0||Z0!==F0)J.stencilFunc(P0,x0,F0),d=P0,J0=x0,Z0=F0},setOp:function(P0,x0,F0){if(G0!==P0||w0!==x0||I0!==F0)J.stencilOp(P0,x0,F0),G0=P0,w0=x0,I0=F0},setLocked:function(P0){S=P0},setClear:function(P0){if(q0!==P0)J.clearStencil(P0),q0=P0},reset:function(){S=!1,n=null,d=null,J0=null,Z0=null,G0=null,w0=null,I0=null,q0=null}}}let K=new $,X=new Z,H=new W,Y={},U=new WeakMap,G={},E={},N={},F=new WeakMap,L=[],V=null,q=!1,O=null,z=null,_=null,k=null,C=null,w=null,R=null,B=new R0(0,0,0),T=0,p=!1,A=null,g=null,i=null,P=null,c=null,a=J.getParameter(J.MAX_COMBINED_TEXTURE_IMAGE_UNITS),x=!1,K0=0,u=J.getParameter(J.VERSION);if(u.indexOf("WebGL")!==-1)K0=parseFloat(/^WebGL (\d)/.exec(u)[1]),x=K0>=1;else if(u.indexOf("OpenGL ES")!==-1)K0=parseFloat(/^OpenGL ES (\d)/.exec(u)[1]),x=K0>=2;let t=null,$0={},z0=J.getParameter(J.SCISSOR_BOX),o=J.getParameter(J.VIEWPORT),Q0=new a0().fromArray(z0),k0=new a0().fromArray(o);function A0(S,n,d,J0){let Z0=new Uint8Array(4),G0=J.createTexture();J.bindTexture(S,G0),J.texParameteri(S,J.TEXTURE_MIN_FILTER,J.NEAREST),J.texParameteri(S,J.TEXTURE_MAG_FILTER,J.NEAREST);for(let w0=0;w0<d;w0++)if(S===J.TEXTURE_3D||S===J.TEXTURE_2D_ARRAY)J.texImage3D(n,0,J.RGBA,1,1,J0,0,J.RGBA,J.UNSIGNED_BYTE,Z0);else J.texImage2D(n+w0,0,J.RGBA,1,1,0,J.RGBA,J.UNSIGNED_BYTE,Z0);return G0}let T0={};T0[J.TEXTURE_2D]=A0(J.TEXTURE_2D,J.TEXTURE_2D,1),T0[J.TEXTURE_CUBE_MAP]=A0(J.TEXTURE_CUBE_MAP,J.TEXTURE_CUBE_MAP_POSITIVE_X,6),T0[J.TEXTURE_2D_ARRAY]=A0(J.TEXTURE_2D_ARRAY,J.TEXTURE_2D_ARRAY,1,1),T0[J.TEXTURE_3D]=A0(J.TEXTURE_3D,J.TEXTURE_3D,1,1),K.setClear(0,0,0,1),X.setClear(1),H.setClear(0),B0(J.DEPTH_TEST),X.setFunc(N$),oJ(!1),LJ(U$),B0(J.CULL_FACE),RJ(b8);function B0(S){if(G[S]!==!0)J.enable(S),G[S]=!0}function t0(S){if(G[S]!==!1)J.disable(S),G[S]=!1}function l0(S,n){if(N[S]!==n){if(J.bindFramebuffer(S,n),N[S]=n,S===J.DRAW_FRAMEBUFFER)N[J.FRAMEBUFFER]=n;if(S===J.FRAMEBUFFER)N[J.DRAW_FRAMEBUFFER]=n;return!0}return!1}function b0(S,n){let d=L,J0=!1;if(S){if(d=F.get(n),d===void 0)d=[],F.set(n,d);let Z0=S.textures;if(d.length!==Z0.length||d[0]!==J.COLOR_ATTACHMENT0){for(let G0=0,w0=Z0.length;G0<w0;G0++)d[G0]=J.COLOR_ATTACHMENT0+G0;d.length=Z0.length,J0=!0}}else if(d[0]!==J.BACK)d[0]=J.BACK,J0=!0;if(J0)J.drawBuffers(d)}function XJ(S){if(V!==S)return J.useProgram(S),V=S,!0;return!1}let n0={[Q7]:J.FUNC_ADD,[rW]:J.FUNC_SUBTRACT,[tW]:J.FUNC_REVERSE_SUBTRACT};n0[eW]=J.MIN,n0[JK]=J.MAX;let qJ={[QK]:J.ZERO,[$K]:J.ONE,[ZK]:J.SRC_COLOR,[KK]:J.SRC_ALPHA,[EK]:J.SRC_ALPHA_SATURATE,[UK]:J.DST_COLOR,[HK]:J.DST_ALPHA,[WK]:J.ONE_MINUS_SRC_COLOR,[XK]:J.ONE_MINUS_SRC_ALPHA,[GK]:J.ONE_MINUS_DST_COLOR,[YK]:J.ONE_MINUS_DST_ALPHA,[NK]:J.CONSTANT_COLOR,[qK]:J.ONE_MINUS_CONSTANT_COLOR,[FK]:J.CONSTANT_ALPHA,[OK]:J.ONE_MINUS_CONSTANT_ALPHA};function RJ(S,n,d,J0,Z0,G0,w0,I0,q0,P0){if(S===b8){if(q===!0)t0(J.BLEND),q=!1;return}if(q===!1)B0(J.BLEND),q=!0;if(S!==aW){if(S!==O||P0!==p){if(z!==Q7||C!==Q7)J.blendEquation(J.FUNC_ADD),z=Q7,C=Q7;if(P0)switch(S){case B9:J.blendFuncSeparate(J.ONE,J.ONE_MINUS_SRC_ALPHA,J.ONE,J.ONE_MINUS_SRC_ALPHA);break;case x8:J.blendFunc(J.ONE,J.ONE);break;case G$:J.blendFuncSeparate(J.ZERO,J.ONE_MINUS_SRC_COLOR,J.ZERO,J.ONE);break;case E$:J.blendFuncSeparate(J.DST_COLOR,J.ONE_MINUS_SRC_ALPHA,J.ZERO,J.ONE);break;default:j0("WebGLState: Invalid blending: ",S);break}else switch(S){case B9:J.blendFuncSeparate(J.SRC_ALPHA,J.ONE_MINUS_SRC_ALPHA,J.ONE,J.ONE_MINUS_SRC_ALPHA);break;case x8:J.blendFuncSeparate(J.SRC_ALPHA,J.ONE,J.ONE,J.ONE);break;case G$:j0("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case E$:j0("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:j0("WebGLState: Invalid blending: ",S);break}_=null,k=null,w=null,R=null,B.set(0,0,0),T=0,O=S,p=P0}return}if(Z0=Z0||n,G0=G0||d,w0=w0||J0,n!==z||Z0!==C)J.blendEquationSeparate(n0[n],n0[Z0]),z=n,C=Z0;if(d!==_||J0!==k||G0!==w||w0!==R)J.blendFuncSeparate(qJ[d],qJ[J0],qJ[G0],qJ[w0]),_=d,k=J0,w=G0,R=w0;if(I0.equals(B)===!1||q0!==T)J.blendColor(I0.r,I0.g,I0.b,q0),B.copy(I0),T=q0;O=S,p=!1}function lJ(S,n){S.side===nJ?t0(J.CULL_FACE):B0(J.CULL_FACE);let d=S.side===cJ;if(n)d=!d;oJ(d),S.blending===B9&&S.transparent===!1?RJ(b8):RJ(S.blending,S.blendEquation,S.blendSrc,S.blendDst,S.blendEquationAlpha,S.blendSrcAlpha,S.blendDstAlpha,S.blendColor,S.blendAlpha,S.premultipliedAlpha),X.setFunc(S.depthFunc),X.setTest(S.depthTest),X.setMask(S.depthWrite),K.setMask(S.colorWrite);let J0=S.stencilWrite;if(H.setTest(J0),J0)H.setMask(S.stencilWriteMask),H.setFunc(S.stencilFunc,S.stencilRef,S.stencilFuncMask),H.setOp(S.stencilFail,S.stencilZFail,S.stencilZPass);dJ(S.polygonOffset,S.polygonOffsetFactor,S.polygonOffsetUnits),S.alphaToCoverage===!0?B0(J.SAMPLE_ALPHA_TO_COVERAGE):t0(J.SAMPLE_ALPHA_TO_COVERAGE)}function oJ(S){if(A!==S){if(S)J.frontFace(J.CW);else J.frontFace(J.CCW);A=S}}function LJ(S){if(S!==sW){if(B0(J.CULL_FACE),S!==g)if(S===U$)J.cullFace(J.BACK);else if(S===iW)J.cullFace(J.FRONT);else J.cullFace(J.FRONT_AND_BACK)}else t0(J.CULL_FACE);g=S}function TJ(S){if(S!==i){if(x)J.lineWidth(S);i=S}}function dJ(S,n,d){if(S){if(B0(J.POLYGON_OFFSET_FILL),P!==n||c!==d){if(P=n,c=d,X.getReversed())n=-n,d=-d;J.polygonOffset(n,d)}}else t0(J.POLYGON_OFFSET_FILL)}function uJ(S){if(S)B0(J.SCISSOR_TEST);else t0(J.SCISSOR_TEST)}function G8(S){if(S===void 0)S=J.TEXTURE0+a-1;if(t!==S)J.activeTexture(S),t=S}function y(S,n,d){if(d===void 0)if(t===null)d=J.TEXTURE0+a-1;else d=t;let J0=$0[d];if(J0===void 0)J0={type:void 0,texture:void 0},$0[d]=J0;if(J0.type!==S||J0.texture!==n){if(t!==d)J.activeTexture(d),t=d;J.bindTexture(S,n||T0[S]),J0.type=S,J0.texture=n}}function E8(){let S=$0[t];if(S!==void 0&&S.type!==void 0)J.bindTexture(S.type,null),S.type=void 0,S.texture=void 0}function JJ(){try{J.compressedTexImage2D(...arguments)}catch(S){j0("WebGLState:",S)}}function zJ(){try{J.compressedTexImage3D(...arguments)}catch(S){j0("WebGLState:",S)}}function E0(){try{J.texSubImage2D(...arguments)}catch(S){j0("WebGLState:",S)}}function ZJ(){try{J.texSubImage3D(...arguments)}catch(S){j0("WebGLState:",S)}}function S0(){try{J.compressedTexSubImage2D(...arguments)}catch(S){j0("WebGLState:",S)}}function h0(){try{J.compressedTexSubImage3D(...arguments)}catch(S){j0("WebGLState:",S)}}function SJ(){try{J.texStorage2D(...arguments)}catch(S){j0("WebGLState:",S)}}function I(){try{J.texStorage3D(...arguments)}catch(S){j0("WebGLState:",S)}}function D(){try{J.texImage2D(...arguments)}catch(S){j0("WebGLState:",S)}}function h(){try{J.texImage3D(...arguments)}catch(S){j0("WebGLState:",S)}}function e(S){if(E[S]!==void 0)return E[S];else return J.getParameter(S)}function r(S,n){if(E[S]!==n)J.pixelStorei(S,n),E[S]=n}function W0(S){if(Q0.equals(S)===!1)J.scissor(S.x,S.y,S.z,S.w),Q0.copy(S)}function Y0(S){if(k0.equals(S)===!1)J.viewport(S.x,S.y,S.z,S.w),k0.copy(S)}function l(S,n){let d=U.get(n);if(d===void 0)d=new WeakMap,U.set(n,d);let J0=d.get(S);if(J0===void 0)J0=J.getUniformBlockIndex(n,S.name),J.uniformBlockBinding(n,J0,J0),d.set(S,J0)}function s(S,n,d){let Z0=U.get(n).get(S);if(Y[Z0]!==d)J.bindBufferBase(J.UNIFORM_BUFFER,Z0,d),Y[Z0]=d}function X0(){J.disable(J.BLEND),J.disable(J.CULL_FACE),J.disable(J.DEPTH_TEST),J.disable(J.POLYGON_OFFSET_FILL),J.disable(J.SCISSOR_TEST),J.disable(J.STENCIL_TEST),J.disable(J.SAMPLE_ALPHA_TO_COVERAGE),J.blendEquation(J.FUNC_ADD),J.blendFunc(J.ONE,J.ZERO),J.blendFuncSeparate(J.ONE,J.ZERO,J.ONE,J.ZERO),J.blendColor(0,0,0,0),J.colorMask(!0,!0,!0,!0),J.clearColor(0,0,0,0),J.depthMask(!0),J.depthFunc(J.LESS),X.setReversed(!1),J.clearDepth(1),J.stencilMask(4294967295),J.stencilFunc(J.ALWAYS,0,4294967295),J.stencilOp(J.KEEP,J.KEEP,J.KEEP),J.clearStencil(0),J.cullFace(J.BACK),J.frontFace(J.CCW),J.polygonOffset(0,0),J.activeTexture(J.TEXTURE0),J.bindFramebuffer(J.FRAMEBUFFER,null),J.bindFramebuffer(J.DRAW_FRAMEBUFFER,null),J.bindFramebuffer(J.READ_FRAMEBUFFER,null),J.useProgram(null),J.lineWidth(1),J.scissor(0,0,J.canvas.width,J.canvas.height),J.viewport(0,0,J.canvas.width,J.canvas.height),J.pixelStorei(J.PACK_ALIGNMENT,4),J.pixelStorei(J.UNPACK_ALIGNMENT,4),J.pixelStorei(J.UNPACK_FLIP_Y_WEBGL,!1),J.pixelStorei(J.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),J.pixelStorei(J.UNPACK_COLORSPACE_CONVERSION_WEBGL,J.BROWSER_DEFAULT_WEBGL),J.pixelStorei(J.PACK_ROW_LENGTH,0),J.pixelStorei(J.PACK_SKIP_PIXELS,0),J.pixelStorei(J.PACK_SKIP_ROWS,0),J.pixelStorei(J.UNPACK_ROW_LENGTH,0),J.pixelStorei(J.UNPACK_IMAGE_HEIGHT,0),J.pixelStorei(J.UNPACK_SKIP_PIXELS,0),J.pixelStorei(J.UNPACK_SKIP_ROWS,0),J.pixelStorei(J.UNPACK_SKIP_IMAGES,0),G={},E={},t=null,$0={},N={},Y={},F=new WeakMap,L=[],V=null,q=!1,O=null,z=null,_=null,k=null,C=null,w=null,R=null,B=new R0(0,0,0),T=0,p=!1,A=null,g=null,i=null,P=null,c=null,Q0.set(0,0,J.canvas.width,J.canvas.height),k0.set(0,0,J.canvas.width,J.canvas.height),K.reset(),X.reset(),H.reset()}return{buffers:{color:K,depth:X,stencil:H},enable:B0,disable:t0,bindFramebuffer:l0,drawBuffers:b0,useProgram:XJ,setBlending:RJ,setMaterial:lJ,setFlipSided:oJ,setCullFace:LJ,setLineWidth:TJ,setPolygonOffset:dJ,setScissorTest:uJ,activeTexture:G8,bindTexture:y,unbindTexture:E8,compressedTexImage2D:JJ,compressedTexImage3D:zJ,texImage2D:D,texImage3D:h,pixelStorei:r,getParameter:e,updateUBOMapping:l,uniformBlockBinding:s,texStorage2D:SJ,texStorage3D:I,texSubImage2D:E0,texSubImage3D:ZJ,compressedTexSubImage2D:S0,compressedTexSubImage3D:h0,scissor:W0,viewport:Y0,reset:X0}}function IN(J,Q,$,Z,W,K,X){let H=Q.has("WEBGL_multisampled_render_to_texture")?Q.get("WEBGL_multisampled_render_to_texture"):null,Y=typeof navigator==="undefined"?!1:/OculusBrowser/g.test(navigator.userAgent),U=new L0,G=new WeakMap,E=new Set,N,F=new WeakMap,L=new Set,V=new FinalizationRegistry((I)=>L.delete(I)),q=!1;try{q=typeof OffscreenCanvas!=="undefined"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch(I){}function O(I,D){return q?new OffscreenCanvas(I,D):t9("canvas")}function z(I,D,h){let e=1,r=SJ(I);if(r.width>h||r.height>h)e=h/Math.max(r.width,r.height);if(e<1)if(typeof HTMLImageElement!=="undefined"&&I instanceof HTMLImageElement||typeof HTMLCanvasElement!=="undefined"&&I instanceof HTMLCanvasElement||typeof ImageBitmap!=="undefined"&&I instanceof ImageBitmap||typeof VideoFrame!=="undefined"&&I instanceof VideoFrame){let W0=Math.floor(e*r.width),Y0=Math.floor(e*r.height);if(N===void 0)N=O(W0,Y0);let l=D?O(W0,Y0):N;return l.width=W0,l.height=Y0,l.getContext("2d").drawImage(I,0,0,W0,Y0),C0("WebGLRenderer: Texture has been resized from ("+r.width+"x"+r.height+") to ("+W0+"x"+Y0+")."),l}else{if("data"in I)C0("WebGLRenderer: Image in DataTexture is too big ("+r.width+"x"+r.height+").");return I}return I}function _(I){return I.generateMipmaps}function k(I){J.generateMipmap(I)}function C(I){if(I.isWebGLCubeRenderTarget)return J.TEXTURE_CUBE_MAP;if(I.isWebGL3DRenderTarget)return J.TEXTURE_3D;if(I.isWebGLArrayRenderTarget||I.isCompressedArrayTexture)return J.TEXTURE_2D_ARRAY;return J.TEXTURE_2D}function w(I,D,h,e,r,W0=!1){if(I!==null){if(J[I]!==void 0)return J[I];C0("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+I+"'")}let Y0;if(e){if(Y0=Q.get("EXT_texture_norm16"),!Y0)C0("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension")}let l=D;if(D===J.RED){if(h===J.FLOAT)l=J.R32F;if(h===J.HALF_FLOAT)l=J.R16F;if(h===J.UNSIGNED_BYTE)l=J.R8;if(h===J.UNSIGNED_SHORT&&Y0)l=Y0.R16_EXT;if(h===J.SHORT&&Y0)l=Y0.R16_SNORM_EXT}if(D===J.RED_INTEGER){if(h===J.UNSIGNED_BYTE)l=J.R8UI;if(h===J.UNSIGNED_SHORT)l=J.R16UI;if(h===J.UNSIGNED_INT)l=J.R32UI;if(h===J.BYTE)l=J.R8I;if(h===J.SHORT)l=J.R16I;if(h===J.INT)l=J.R32I}if(D===J.RG){if(h===J.FLOAT)l=J.RG32F;if(h===J.HALF_FLOAT)l=J.RG16F;if(h===J.UNSIGNED_BYTE)l=J.RG8;if(h===J.UNSIGNED_SHORT&&Y0)l=Y0.RG16_EXT;if(h===J.SHORT&&Y0)l=Y0.RG16_SNORM_EXT}if(D===J.RG_INTEGER){if(h===J.UNSIGNED_BYTE)l=J.RG8UI;if(h===J.UNSIGNED_SHORT)l=J.RG16UI;if(h===J.UNSIGNED_INT)l=J.RG32UI;if(h===J.BYTE)l=J.RG8I;if(h===J.SHORT)l=J.RG16I;if(h===J.INT)l=J.RG32I}if(D===J.RGB_INTEGER){if(h===J.UNSIGNED_BYTE)l=J.RGB8UI;if(h===J.UNSIGNED_SHORT)l=J.RGB16UI;if(h===J.UNSIGNED_INT)l=J.RGB32UI;if(h===J.BYTE)l=J.RGB8I;if(h===J.SHORT)l=J.RGB16I;if(h===J.INT)l=J.RGB32I}if(D===J.RGBA_INTEGER){if(h===J.UNSIGNED_BYTE)l=J.RGBA8UI;if(h===J.UNSIGNED_SHORT)l=J.RGBA16UI;if(h===J.UNSIGNED_INT)l=J.RGBA32UI;if(h===J.BYTE)l=J.RGBA8I;if(h===J.SHORT)l=J.RGBA16I;if(h===J.INT)l=J.RGBA32I}if(D===J.RGB){if(h===J.UNSIGNED_SHORT&&Y0)l=Y0.RGB16_EXT;if(h===J.SHORT&&Y0)l=Y0.RGB16_SNORM_EXT;if(h===J.UNSIGNED_INT_5_9_9_9_REV)l=J.RGB9_E5;if(h===J.UNSIGNED_INT_10F_11F_11F_REV)l=J.R11F_G11F_B10F}if(D===J.RGBA){let s=W0?t$:g0.getTransfer(r);if(h===J.FLOAT)l=J.RGBA32F;if(h===J.HALF_FLOAT)l=J.RGBA16F;if(h===J.UNSIGNED_BYTE)l=s===e0?J.SRGB8_ALPHA8:J.RGBA8;if(h===J.UNSIGNED_SHORT&&Y0)l=Y0.RGBA16_EXT;if(h===J.SHORT&&Y0)l=Y0.RGBA16_SNORM_EXT;if(h===J.UNSIGNED_SHORT_4_4_4_4)l=J.RGBA4;if(h===J.UNSIGNED_SHORT_5_5_5_1)l=J.RGB5_A1}if(l===J.R16F||l===J.R32F||l===J.RG16F||l===J.RG32F||l===J.RGBA16F||l===J.RGBA32F)Q.get("EXT_color_buffer_float");return l}function R(I,D){let h;if(I){if(D===null||D===$9||D===_9)h=J.DEPTH24_STENCIL8;else if(D===g8)h=J.DEPTH32F_STENCIL8;else if(D===u7)h=J.DEPTH24_STENCIL8,C0("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")}else if(D===null||D===$9||D===_9)h=J.DEPTH_COMPONENT24;else if(D===g8)h=J.DEPTH_COMPONENT32F;else if(D===u7)h=J.DEPTH_COMPONENT16;return h}function B(I,D){if(_(I)===!0||I.isFramebufferTexture&&I.minFilter!==R8&&I.minFilter!==fJ)return Math.log2(Math.max(D.width,D.height))+1;else if(I.mipmaps.length>0)return I.mipmaps.length;else if(I.isCompressedTexture&&Array.isArray(I.image))return D.mipmaps.length;else return 1}function T(I){let D=new WeakRef(I);Z.get(I).__ref=D,L.add(D),V.register(I,D,D)}function p(I){let D=Z.get(I).__ref;if(D===void 0)return;L.delete(D),V.unregister(D)}function A(I){i(I.target)}function g(I){P(I.target)}function i(I){if(I.removeEventListener("dispose",A),p(I),a(I),I.isVideoTexture)G.delete(I);if(I.isHTMLTexture)E.delete(I)}function P(I){I.removeEventListener("dispose",g),p(I),K0(I)}function c(){for(let I of L){let D=I.deref();if(D===void 0)continue;if(D.isRenderTarget===!0)P(D);else i(D)}L.clear(),E.clear()}function a(I){let D=Z.get(I);if(D.__webglInit===void 0)return;let h=I.source,e=F.get(h);if(e){let r=e[D.__cacheKey];if(r.usedTimes--,r.usedTimes===0)x(I);if(Object.keys(e).length===0)F.delete(h)}Z.remove(I)}function x(I){let D=Z.get(I);J.deleteTexture(D.__webglTexture);let h=I.source,e=F.get(h);delete e[D.__cacheKey],X.memory.textures--}function K0(I){let D=Z.get(I);if(D.__depthDisposeCallback)D.__depthDisposeCallback();let h=I.depthTexture;if(h&&h.renderTarget===I)i(h);if(I.isWebGLCubeRenderTarget)for(let r=0;r<6;r++){if(Array.isArray(D.__webglFramebuffer[r]))for(let W0=0;W0<D.__webglFramebuffer[r].length;W0++)J.deleteFramebuffer(D.__webglFramebuffer[r][W0]);else J.deleteFramebuffer(D.__webglFramebuffer[r]);if(D.__webglDepthbuffer)J.deleteRenderbuffer(D.__webglDepthbuffer[r])}else{if(Array.isArray(D.__webglFramebuffer))for(let r=0;r<D.__webglFramebuffer.length;r++)J.deleteFramebuffer(D.__webglFramebuffer[r]);else J.deleteFramebuffer(D.__webglFramebuffer);if(D.__webglDepthbuffer)J.deleteRenderbuffer(D.__webglDepthbuffer);if(D.__webglMultisampledFramebuffer)J.deleteFramebuffer(D.__webglMultisampledFramebuffer);if(D.__webglColorRenderbuffer){for(let r=0;r<D.__webglColorRenderbuffer.length;r++)if(D.__webglColorRenderbuffer[r])J.deleteRenderbuffer(D.__webglColorRenderbuffer[r])}if(D.__webglDepthRenderbuffer)J.deleteRenderbuffer(D.__webglDepthRenderbuffer)}let e=I.textures;for(let r=0,W0=e.length;r<W0;r++){let Y0=Z.get(e[r]);if(Y0.__webglTexture)J.deleteTexture(Y0.__webglTexture),X.memory.textures--;Z.remove(e[r])}Z.remove(I)}let u=0;function t(){u=0}function $0(){return u}function z0(I){u=I}function o(){let I=u;if(I>=W.maxTextures)C0("WebGLTextures: Trying to use "+(I+1)+" texture units while this GPU supports only "+W.maxTextures);return u+=1,I}function Q0(I){let D=[];return D.push(I.wrapS),D.push(I.wrapT),D.push(I.wrapR||0),D.push(I.magFilter),D.push(I.minFilter),D.push(I.anisotropy),D.push(I.internalFormat),D.push(I.format),D.push(I.type),D.push(I.generateMipmaps),D.push(I.mipmapsAutoUpdate),D.push(I.premultiplyAlpha),D.push(I.flipY),D.push(I.unpackAlignment),D.push(I.colorSpace),D.join()}function k0(I,D){let h=Z.get(I);if(I.isVideoTexture)S0(I);if(I.isRenderTargetTexture===!1&&I.isExternalTexture!==!0&&I.version>0&&h.__version!==I.version){let e=I.image;if(e===null)C0("WebGLRenderer: Texture marked for update but no image data found.");else if(e.complete===!1)C0("WebGLRenderer: Texture marked for update but image is incomplete");else{lJ(h,I,D);return}}else if(I.isExternalTexture)h.__webglTexture=I.sourceTexture?I.sourceTexture:null;$.bindTexture(J.TEXTURE_2D,h.__webglTexture,J.TEXTURE0+D)}function A0(I,D){let h=Z.get(I);if(I.isRenderTargetTexture===!1&&I.version>0&&h.__version!==I.version){lJ(h,I,D);return}else if(I.isExternalTexture)h.__webglTexture=I.sourceTexture?I.sourceTexture:null;$.bindTexture(J.TEXTURE_2D_ARRAY,h.__webglTexture,J.TEXTURE0+D)}function T0(I,D){let h=Z.get(I);if(I.isRenderTargetTexture===!1&&I.version>0&&h.__version!==I.version){lJ(h,I,D);return}$.bindTexture(J.TEXTURE_3D,h.__webglTexture,J.TEXTURE0+D)}function B0(I,D){let h=Z.get(I);if(I.version>0&&h.__version!==I.version){oJ(h,I,D);return}$.bindTexture(J.TEXTURE_CUBE_MAP,h.__webglTexture,J.TEXTURE0+D)}let t0={[Z7]:J.REPEAT,[W7]:J.CLAMP_TO_EDGE,[i6]:J.MIRRORED_REPEAT},l0={[R8]:J.NEAREST,[o6]:J.NEAREST_MIPMAP_NEAREST,[z9]:J.NEAREST_MIPMAP_LINEAR,[fJ]:J.LINEAR,[K7]:J.LINEAR_MIPMAP_NEAREST,[L8]:J.LINEAR_MIPMAP_LINEAR},b0={[yK]:J.NEVER,[QZ]:J.ALWAYS,[hK]:J.LESS,[e$]:J.LEQUAL,[fK]:J.EQUAL,[JZ]:J.GEQUAL,[bK]:J.GREATER,[xK]:J.NOTEQUAL};function XJ(I,D){if(D.type===g8&&Q.has("OES_texture_float_linear")===!1&&(D.magFilter===fJ||D.magFilter===K7||D.magFilter===z9||D.magFilter===L8||D.minFilter===fJ||D.minFilter===K7||D.minFilter===z9||D.minFilter===L8))C0("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device.");if(J.texParameteri(I,J.TEXTURE_WRAP_S,t0[D.wrapS]),J.texParameteri(I,J.TEXTURE_WRAP_T,t0[D.wrapT]),I===J.TEXTURE_3D||I===J.TEXTURE_2D_ARRAY)J.texParameteri(I,J.TEXTURE_WRAP_R,t0[D.wrapR]);if(J.texParameteri(I,J.TEXTURE_MAG_FILTER,l0[D.magFilter]),J.texParameteri(I,J.TEXTURE_MIN_FILTER,l0[D.minFilter]),D.compareFunction)J.texParameteri(I,J.TEXTURE_COMPARE_MODE,J.COMPARE_REF_TO_TEXTURE),J.texParameteri(I,J.TEXTURE_COMPARE_FUNC,b0[D.compareFunction]);if(Q.has("EXT_texture_filter_anisotropic")===!0){if(D.magFilter===R8)return;if(D.minFilter!==z9&&D.minFilter!==L8)return;if(D.type===g8&&Q.has("OES_texture_float_linear")===!1)return;if(D.anisotropy>1||Z.get(D).__currentAnisotropy){let h=Q.get("EXT_texture_filter_anisotropic");J.texParameterf(I,h.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(D.anisotropy,W.getMaxAnisotropy())),Z.get(D).__currentAnisotropy=D.anisotropy}}}function n0(I,D){let h=!1;if(I.__webglInit===void 0)I.__webglInit=!0,D.addEventListener("dispose",A),T(D);let e=D.source,r=F.get(e);if(r===void 0)r={},F.set(e,r);let W0=Q0(D);if(W0!==I.__cacheKey){if(r[W0]===void 0)r[W0]={texture:J.createTexture(),usedTimes:0},X.memory.textures++,h=!0;r[W0].usedTimes++;let Y0=r[I.__cacheKey];if(Y0!==void 0){if(r[I.__cacheKey].usedTimes--,Y0.usedTimes===0)x(D)}I.__cacheKey=W0,I.__webglTexture=r[W0].texture}return h}function qJ(I,D,h){return Math.floor(Math.floor(I/h)/D)}function RJ(I,D,h,e){let W0=I.updateRanges;if(W0.length===0)$.texSubImage2D(J.TEXTURE_2D,0,0,0,D.width,D.height,h,e,D.data);else{W0.sort((S,n)=>S.start-n.start);let Y0=0;for(let S=1;S<W0.length;S++){let n=W0[Y0],d=W0[S],J0=n.start+n.count,Z0=qJ(d.start,D.width,4),G0=qJ(n.start,D.width,4);if(d.start<=J0+1&&Z0===G0&&qJ(d.start+d.count-1,D.width,4)===Z0)n.count=Math.max(n.count,d.start+d.count-n.start);else++Y0,W0[Y0]=d}W0.length=Y0+1;let l=$.getParameter(J.UNPACK_ROW_LENGTH),s=$.getParameter(J.UNPACK_SKIP_PIXELS),X0=$.getParameter(J.UNPACK_SKIP_ROWS);$.pixelStorei(J.UNPACK_ROW_LENGTH,D.width);for(let S=0,n=W0.length;S<n;S++){let d=W0[S],J0=Math.floor(d.start/4),Z0=Math.ceil(d.count/4),G0=J0%D.width,w0=Math.floor(J0/D.width),I0=Z0,q0=1;$.pixelStorei(J.UNPACK_SKIP_PIXELS,G0),$.pixelStorei(J.UNPACK_SKIP_ROWS,w0),$.texSubImage2D(J.TEXTURE_2D,0,G0,w0,I0,1,h,e,D.data)}I.clearUpdateRanges(),$.pixelStorei(J.UNPACK_ROW_LENGTH,l),$.pixelStorei(J.UNPACK_SKIP_PIXELS,s),$.pixelStorei(J.UNPACK_SKIP_ROWS,X0)}}function lJ(I,D,h){let e=J.TEXTURE_2D;if(D.isDataArrayTexture||D.isCompressedArrayTexture)e=J.TEXTURE_2D_ARRAY;if(D.isData3DTexture)e=J.TEXTURE_3D;let r=n0(I,D),W0=D.source;$.bindTexture(e,I.__webglTexture,J.TEXTURE0+h);let Y0=Z.get(W0);if(W0.version!==Y0.__version||r===!0){if($.activeTexture(J.TEXTURE0+h),(typeof ImageBitmap!=="undefined"&&D.image instanceof ImageBitmap)===!1){let q0=g0.getPrimaries(g0.workingColorSpace),P0=D.colorSpace===C9?null:g0.getPrimaries(D.colorSpace),x0=D.colorSpace===C9||q0===P0?J.NONE:J.BROWSER_DEFAULT_WEBGL;$.pixelStorei(J.UNPACK_FLIP_Y_WEBGL,D.flipY),$.pixelStorei(J.UNPACK_PREMULTIPLY_ALPHA_WEBGL,D.premultiplyAlpha),$.pixelStorei(J.UNPACK_COLORSPACE_CONVERSION_WEBGL,x0)}$.pixelStorei(J.UNPACK_ALIGNMENT,D.unpackAlignment);let s=z(D.image,!1,W.maxTextureSize);s=h0(D,s);let X0=K.convert(D.format,D.colorSpace),S=K.convert(D.type),n=w(D.internalFormat,X0,S,D.normalized,D.colorSpace,D.isVideoTexture);XJ(e,D);let d,J0=D.mipmaps,Z0=D.isVideoTexture!==!0,G0=Y0.__version===void 0||r===!0,w0=W0.dataReady,I0=B(D,s);if(D.isDepthTexture){if(n=R(D.format===Z9,D.type),G0)if(Z0)$.texStorage2D(J.TEXTURE_2D,1,n,s.width,s.height);else $.texImage2D(J.TEXTURE_2D,0,n,s.width,s.height,0,X0,S,null)}else if(D.isDataTexture)if(J0.length>0){if(Z0&&G0)$.texStorage2D(J.TEXTURE_2D,I0,n,J0[0].width,J0[0].height);for(let q0=0,P0=J0.length;q0<P0;q0++)if(d=J0[q0],Z0){if(w0)$.texSubImage2D(J.TEXTURE_2D,q0,0,0,d.width,d.height,X0,S,d.data)}else $.texImage2D(J.TEXTURE_2D,q0,n,d.width,d.height,0,X0,S,d.data);D.generateMipmaps=!1}else if(Z0){if(G0)$.texStorage2D(J.TEXTURE_2D,I0,n,s.width,s.height);if(w0)RJ(D,s,X0,S)}else $.texImage2D(J.TEXTURE_2D,0,n,s.width,s.height,0,X0,S,s.data);else if(D.isCompressedTexture)if(D.isCompressedArrayTexture){if(Z0&&G0)$.texStorage3D(J.TEXTURE_2D_ARRAY,I0,n,J0[0].width,J0[0].height,s.depth);for(let q0=0,P0=J0.length;q0<P0;q0++)if(d=J0[q0],D.format!==p8)if(X0!==null)if(Z0){if(w0)if(D.layerUpdates.size>0){let x0=_Z(d.width,d.height,D.format,D.type);for(let F0 of D.layerUpdates){let QJ=d.data.subarray(F0*x0/d.data.BYTES_PER_ELEMENT,(F0+1)*x0/d.data.BYTES_PER_ELEMENT);$.compressedTexSubImage3D(J.TEXTURE_2D_ARRAY,q0,0,0,F0,d.width,d.height,1,X0,QJ)}}else $.compressedTexSubImage3D(J.TEXTURE_2D_ARRAY,q0,0,0,0,d.width,d.height,s.depth,X0,d.data)}else $.compressedTexImage3D(J.TEXTURE_2D_ARRAY,q0,n,d.width,d.height,s.depth,0,d.data,0,0);else C0("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else if(Z0){if(w0)$.texSubImage3D(J.TEXTURE_2D_ARRAY,q0,0,0,0,d.width,d.height,s.depth,X0,S,d.data)}else $.texImage3D(J.TEXTURE_2D_ARRAY,q0,n,d.width,d.height,s.depth,0,X0,S,d.data);if(D.layerUpdates.size>0)D.clearLayerUpdates()}else{if(Z0&&G0)$.texStorage2D(J.TEXTURE_2D,I0,n,J0[0].width,J0[0].height);for(let q0=0,P0=J0.length;q0<P0;q0++)if(d=J0[q0],D.format!==p8)if(X0!==null)if(Z0){if(w0)$.compressedTexSubImage2D(J.TEXTURE_2D,q0,0,0,d.width,d.height,X0,d.data)}else $.compressedTexImage2D(J.TEXTURE_2D,q0,n,d.width,d.height,0,d.data);else C0("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else if(Z0){if(w0)$.texSubImage2D(J.TEXTURE_2D,q0,0,0,d.width,d.height,X0,S,d.data)}else $.texImage2D(J.TEXTURE_2D,q0,n,d.width,d.height,0,X0,S,d.data)}else if(D.isDataArrayTexture)if(Z0){if(G0)$.texStorage3D(J.TEXTURE_2D_ARRAY,I0,n,s.width,s.height,s.depth);if(w0)if(D.layerUpdates.size>0){let q0=_Z(s.width,s.height,D.format,D.type);for(let P0 of D.layerUpdates){let x0=s.data.subarray(P0*q0/s.data.BYTES_PER_ELEMENT,(P0+1)*q0/s.data.BYTES_PER_ELEMENT);$.texSubImage3D(J.TEXTURE_2D_ARRAY,0,0,0,P0,s.width,s.height,1,X0,S,x0)}D.clearLayerUpdates()}else $.texSubImage3D(J.TEXTURE_2D_ARRAY,0,0,0,0,s.width,s.height,s.depth,X0,S,s.data)}else $.texImage3D(J.TEXTURE_2D_ARRAY,0,n,s.width,s.height,s.depth,0,X0,S,s.data);else if(D.isData3DTexture)if(Z0){if(G0)$.texStorage3D(J.TEXTURE_3D,I0,n,s.width,s.height,s.depth);if(w0)$.texSubImage3D(J.TEXTURE_3D,0,0,0,0,s.width,s.height,s.depth,X0,S,s.data)}else $.texImage3D(J.TEXTURE_3D,0,n,s.width,s.height,s.depth,0,X0,S,s.data);else if(D.isFramebufferTexture){if(G0)if(Z0)$.texStorage2D(J.TEXTURE_2D,I0,n,s.width,s.height);else{let{width:q0,height:P0}=s;for(let x0=0;x0<I0;x0++)$.texImage2D(J.TEXTURE_2D,x0,n,q0,P0,0,X0,S,null),q0>>=1,P0>>=1}}else if(D.isHTMLTexture){if("texElementImage2D"in J){let q0=J.canvas;if(!q0.hasAttribute("layoutsubtree"))q0.setAttribute("layoutsubtree","true");if(s.parentNode!==q0){q0.appendChild(s),E.add(D),q0.onpaint=(P0)=>{let x0=P0.changedElements;for(let F0 of E)if(x0.includes(F0.image))F0.needsUpdate=!0},q0.requestPaint();return}if(J.texElementImage2D.length===3)J.texElementImage2D(J.TEXTURE_2D,J.RGBA8,s);else{let{RGBA:x0,RGBA:F0,UNSIGNED_BYTE:QJ}=J;J.texElementImage2D(J.TEXTURE_2D,0,x0,F0,QJ,s)}J.texParameteri(J.TEXTURE_2D,J.TEXTURE_MIN_FILTER,J.LINEAR),J.texParameteri(J.TEXTURE_2D,J.TEXTURE_WRAP_S,J.CLAMP_TO_EDGE),J.texParameteri(J.TEXTURE_2D,J.TEXTURE_WRAP_T,J.CLAMP_TO_EDGE)}}else if(J0.length>0){if(Z0&&G0){let q0=SJ(J0[0]);$.texStorage2D(J.TEXTURE_2D,I0,n,q0.width,q0.height)}for(let q0=0,P0=J0.length;q0<P0;q0++)if(d=J0[q0],Z0){if(w0)$.texSubImage2D(J.TEXTURE_2D,q0,0,0,X0,S,d)}else $.texImage2D(J.TEXTURE_2D,q0,n,X0,S,d);D.generateMipmaps=!1}else if(Z0){if(G0){let q0=SJ(s);$.texStorage2D(J.TEXTURE_2D,I0,n,q0.width,q0.height)}if(w0)$.texSubImage2D(J.TEXTURE_2D,0,0,0,X0,S,s)}else $.texImage2D(J.TEXTURE_2D,0,n,X0,S,s);if(_(D)&&D.mipmapsAutoUpdate===!0)k(e);if(Y0.__version=W0.version,D.onUpdate)D.onUpdate(D)}I.__version=D.version}function oJ(I,D,h){if(D.image.length!==6)return;let e=n0(I,D),r=D.source;$.bindTexture(J.TEXTURE_CUBE_MAP,I.__webglTexture,J.TEXTURE0+h);let W0=Z.get(r);if(r.version!==W0.__version||e===!0){$.activeTexture(J.TEXTURE0+h);let Y0=g0.getPrimaries(g0.workingColorSpace),l=D.colorSpace===C9?null:g0.getPrimaries(D.colorSpace),s=D.colorSpace===C9||Y0===l?J.NONE:J.BROWSER_DEFAULT_WEBGL;$.pixelStorei(J.UNPACK_FLIP_Y_WEBGL,D.flipY),$.pixelStorei(J.UNPACK_PREMULTIPLY_ALPHA_WEBGL,D.premultiplyAlpha),$.pixelStorei(J.UNPACK_ALIGNMENT,D.unpackAlignment),$.pixelStorei(J.UNPACK_COLORSPACE_CONVERSION_WEBGL,s);let X0=D.isCompressedTexture||D.image[0].isCompressedTexture,S=D.image[0]&&D.image[0].isDataTexture,n=[];for(let F0=0;F0<6;F0++){if(!X0&&!S)n[F0]=z(D.image[F0],!0,W.maxCubemapSize);else n[F0]=S?D.image[F0].image:D.image[F0];n[F0]=h0(D,n[F0])}let d=n[0],J0=K.convert(D.format,D.colorSpace),Z0=K.convert(D.type),G0=w(D.internalFormat,J0,Z0,D.normalized,D.colorSpace),w0=D.isVideoTexture!==!0,I0=W0.__version===void 0||e===!0,q0=r.dataReady,P0=B(D,d);XJ(J.TEXTURE_CUBE_MAP,D);let x0;if(D.isDepthTexture){if(G0=R(D.format===Z9,D.type),I0)if(w0)$.texStorage2D(J.TEXTURE_CUBE_MAP,1,G0,d.width,d.height);else for(let F0=0;F0<6;F0++)$.texImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+F0,0,G0,d.width,d.height,0,J0,Z0,null)}else if(X0){if(w0&&I0)$.texStorage2D(J.TEXTURE_CUBE_MAP,P0,G0,d.width,d.height);for(let F0=0;F0<6;F0++){x0=n[F0].mipmaps;for(let QJ=0;QJ<x0.length;QJ++){let _J=x0[QJ];if(D.format!==p8)if(J0!==null)if(w0){if(q0)$.compressedTexSubImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+F0,QJ,0,0,_J.width,_J.height,J0,_J.data)}else $.compressedTexImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+F0,QJ,G0,_J.width,_J.height,0,_J.data);else C0("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()");else if(w0){if(q0)$.texSubImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+F0,QJ,0,0,_J.width,_J.height,J0,Z0,_J.data)}else $.texImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+F0,QJ,G0,_J.width,_J.height,0,J0,Z0,_J.data)}}}else{if(x0=D.mipmaps,w0&&I0){if(x0.length>0)P0++;let F0=SJ(n[0]);$.texStorage2D(J.TEXTURE_CUBE_MAP,P0,G0,F0.width,F0.height)}for(let F0=0;F0<6;F0++)if(S){if(w0){if(q0)$.texSubImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+F0,0,0,0,n[F0].width,n[F0].height,J0,Z0,n[F0].data)}else $.texImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+F0,0,G0,n[F0].width,n[F0].height,0,J0,Z0,n[F0].data);for(let QJ=0;QJ<x0.length;QJ++){let w8=x0[QJ].image[F0].image;if(w0){if(q0)$.texSubImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+F0,QJ+1,0,0,w8.width,w8.height,J0,Z0,w8.data)}else $.texImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+F0,QJ+1,G0,w8.width,w8.height,0,J0,Z0,w8.data)}}else{if(w0){if(q0)$.texSubImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+F0,0,0,0,J0,Z0,n[F0])}else $.texImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+F0,0,G0,J0,Z0,n[F0]);for(let QJ=0;QJ<x0.length;QJ++){let _J=x0[QJ];if(w0){if(q0)$.texSubImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+F0,QJ+1,0,0,J0,Z0,_J.image[F0])}else $.texImage2D(J.TEXTURE_CUBE_MAP_POSITIVE_X+F0,QJ+1,G0,J0,Z0,_J.image[F0])}}}if(_(D)&&D.mipmapsAutoUpdate===!0)k(J.TEXTURE_CUBE_MAP);if(W0.__version=r.version,D.onUpdate)D.onUpdate(D)}I.__version=D.version}function LJ(I,D,h,e,r,W0){let Y0=K.convert(h.format,h.colorSpace),l=K.convert(h.type),s=w(h.internalFormat,Y0,l,h.normalized,h.colorSpace),X0=Z.get(D),S=Z.get(h);if(S.__renderTarget=D,!X0.__hasExternalTextures){let n=Math.max(1,D.width>>W0),d=Math.max(1,D.height>>W0);if(r===J.TEXTURE_3D||r===J.TEXTURE_2D_ARRAY)$.texImage3D(r,W0,s,n,d,D.depth,0,Y0,l,null);else $.texImage2D(r,W0,s,n,d,0,Y0,l,null)}if($.bindFramebuffer(J.FRAMEBUFFER,I),ZJ(D))H.framebufferTexture2DMultisampleEXT(J.FRAMEBUFFER,e,r,S.__webglTexture,0,E0(D));else if(r===J.TEXTURE_2D||r>=J.TEXTURE_CUBE_MAP_POSITIVE_X&&r<=J.TEXTURE_CUBE_MAP_NEGATIVE_Z)J.framebufferTexture2D(J.FRAMEBUFFER,e,r,S.__webglTexture,W0);$.bindFramebuffer(J.FRAMEBUFFER,null)}function TJ(I,D,h){if(J.bindRenderbuffer(J.RENDERBUFFER,I),D.depthBuffer){let e=D.depthTexture,r=e&&e.isDepthTexture?e.type:null,W0=R(D.stencilBuffer,r),Y0=D.stencilBuffer?J.DEPTH_STENCIL_ATTACHMENT:J.DEPTH_ATTACHMENT;if(ZJ(D))H.renderbufferStorageMultisampleEXT(J.RENDERBUFFER,E0(D),W0,D.width,D.height);else if(h)J.renderbufferStorageMultisample(J.RENDERBUFFER,E0(D),W0,D.width,D.height);else J.renderbufferStorage(J.RENDERBUFFER,W0,D.width,D.height);J.framebufferRenderbuffer(J.FRAMEBUFFER,Y0,J.RENDERBUFFER,I)}else{let e=D.textures;for(let r=0;r<e.length;r++){let W0=e[r],Y0=K.convert(W0.format,W0.colorSpace),l=K.convert(W0.type),s=w(W0.internalFormat,Y0,l,W0.normalized,W0.colorSpace);if(ZJ(D))H.renderbufferStorageMultisampleEXT(J.RENDERBUFFER,E0(D),s,D.width,D.height);else if(h)J.renderbufferStorageMultisample(J.RENDERBUFFER,E0(D),s,D.width,D.height);else J.renderbufferStorage(J.RENDERBUFFER,s,D.width,D.height)}}J.bindRenderbuffer(J.RENDERBUFFER,null)}function dJ(I,D,h){let e=D.isWebGLCubeRenderTarget===!0;if($.bindFramebuffer(J.FRAMEBUFFER,I),!(D.depthTexture&&D.depthTexture.isDepthTexture))throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");let r=Z.get(D.depthTexture);r.__renderTarget=D;let W0=e?D.depthTexture.image[0]:D.depthTexture.image;if(!r.__webglTexture||W0.width!==D.width||W0.height!==D.height)W0.width=D.width,W0.height=D.height,D.depthTexture.needsUpdate=!0;if(e)B0(D.depthTexture,0);else k0(D.depthTexture,0);let Y0=r.__webglTexture,l=E0(D),s=e?J.TEXTURE_CUBE_MAP_POSITIVE_X+h:J.TEXTURE_2D,X0=D.depthTexture.format===Z9?J.DEPTH_STENCIL_ATTACHMENT:J.DEPTH_ATTACHMENT;if(D.depthTexture.format===X7)if(ZJ(D))H.framebufferTexture2DMultisampleEXT(J.FRAMEBUFFER,X0,s,Y0,0,l);else J.framebufferTexture2D(J.FRAMEBUFFER,X0,s,Y0,0);else if(D.depthTexture.format===Z9)if(ZJ(D))H.framebufferTexture2DMultisampleEXT(J.FRAMEBUFFER,X0,s,Y0,0,l);else J.framebufferTexture2D(J.FRAMEBUFFER,X0,s,Y0,0);else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.")}function uJ(I){let D=Z.get(I),h=I.isWebGLCubeRenderTarget===!0;if(D.__boundDepthTexture!==I.depthTexture){let e=I.depthTexture;if(D.__depthDisposeCallback)D.__depthDisposeCallback();if(e){let r=()=>{delete D.__boundDepthTexture,delete D.__depthDisposeCallback,e.removeEventListener("dispose",r)};e.addEventListener("dispose",r),D.__depthDisposeCallback=r}D.__boundDepthTexture=e}if(I.depthTexture&&!D.__autoAllocateDepthBuffer)if(h)for(let e=0;e<6;e++)dJ(D.__webglFramebuffer[e],I,e);else if(I.texture.mipmaps.length>0)dJ(D.__webglFramebuffer[0],I,0);else dJ(D.__webglFramebuffer,I,0);else if(h){D.__webglDepthbuffer=[];for(let e=0;e<6;e++)if($.bindFramebuffer(J.FRAMEBUFFER,D.__webglFramebuffer[e]),D.__webglDepthbuffer[e]===void 0)D.__webglDepthbuffer[e]=J.createRenderbuffer(),TJ(D.__webglDepthbuffer[e],I,!1);else{let r=I.stencilBuffer?J.DEPTH_STENCIL_ATTACHMENT:J.DEPTH_ATTACHMENT,W0=D.__webglDepthbuffer[e];J.bindRenderbuffer(J.RENDERBUFFER,W0),J.framebufferRenderbuffer(J.FRAMEBUFFER,r,J.RENDERBUFFER,W0)}}else{if(I.texture.mipmaps.length>0)$.bindFramebuffer(J.FRAMEBUFFER,D.__webglFramebuffer[0]);else $.bindFramebuffer(J.FRAMEBUFFER,D.__webglFramebuffer);if(D.__webglDepthbuffer===void 0)D.__webglDepthbuffer=J.createRenderbuffer(),TJ(D.__webglDepthbuffer,I,!1);else{let r=I.stencilBuffer?J.DEPTH_STENCIL_ATTACHMENT:J.DEPTH_ATTACHMENT,W0=D.__webglDepthbuffer;J.bindRenderbuffer(J.RENDERBUFFER,W0),J.framebufferRenderbuffer(J.FRAMEBUFFER,r,J.RENDERBUFFER,W0)}}$.bindFramebuffer(J.FRAMEBUFFER,null)}function G8(I,D,h){let e=Z.get(I);if(D!==void 0)LJ(e.__webglFramebuffer,I,I.texture,J.COLOR_ATTACHMENT0,J.TEXTURE_2D,0);if(h!==void 0)uJ(I)}function y(I){let D=I.texture,h=Z.get(I),e=Z.get(D);I.addEventListener("dispose",g),T(I);let r=I.textures,W0=I.isWebGLCubeRenderTarget===!0,Y0=r.length>1;if(!Y0){if(e.__webglTexture===void 0)e.__webglTexture=J.createTexture();e.__version=D.version,X.memory.textures++}if(W0){h.__webglFramebuffer=[];for(let l=0;l<6;l++)if(D.mipmaps.length>0){h.__webglFramebuffer[l]=[];for(let s=0;s<D.mipmaps.length;s++)h.__webglFramebuffer[l][s]=J.createFramebuffer()}else h.__webglFramebuffer[l]=J.createFramebuffer()}else{if(D.mipmaps.length>0){h.__webglFramebuffer=[];for(let l=0;l<D.mipmaps.length;l++)h.__webglFramebuffer[l]=J.createFramebuffer()}else h.__webglFramebuffer=J.createFramebuffer();if(Y0)for(let l=0,s=r.length;l<s;l++){let X0=Z.get(r[l]);if(X0.__webglTexture===void 0)X0.__webglTexture=J.createTexture(),X.memory.textures++}if(I.samples>0&&ZJ(I)===!1){h.__webglMultisampledFramebuffer=J.createFramebuffer(),h.__webglColorRenderbuffer=[],$.bindFramebuffer(J.FRAMEBUFFER,h.__webglMultisampledFramebuffer);for(let l=0;l<r.length;l++){let s=r[l];h.__webglColorRenderbuffer[l]=J.createRenderbuffer(),J.bindRenderbuffer(J.RENDERBUFFER,h.__webglColorRenderbuffer[l]);let X0=K.convert(s.format,s.colorSpace),S=K.convert(s.type),n=w(s.internalFormat,X0,S,s.normalized,s.colorSpace,I.isXRRenderTarget===!0),d=E0(I);J.renderbufferStorageMultisample(J.RENDERBUFFER,d,n,I.width,I.height),J.framebufferRenderbuffer(J.FRAMEBUFFER,J.COLOR_ATTACHMENT0+l,J.RENDERBUFFER,h.__webglColorRenderbuffer[l])}if(J.bindRenderbuffer(J.RENDERBUFFER,null),I.depthBuffer)h.__webglDepthRenderbuffer=J.createRenderbuffer(),TJ(h.__webglDepthRenderbuffer,I,!0);$.bindFramebuffer(J.FRAMEBUFFER,null)}}if(W0){$.bindTexture(J.TEXTURE_CUBE_MAP,e.__webglTexture),XJ(J.TEXTURE_CUBE_MAP,D);for(let l=0;l<6;l++)if(D.mipmaps.length>0)for(let s=0;s<D.mipmaps.length;s++)LJ(h.__webglFramebuffer[l][s],I,D,J.COLOR_ATTACHMENT0,J.TEXTURE_CUBE_MAP_POSITIVE_X+l,s);else LJ(h.__webglFramebuffer[l],I,D,J.COLOR_ATTACHMENT0,J.TEXTURE_CUBE_MAP_POSITIVE_X+l,0);if(_(D))k(J.TEXTURE_CUBE_MAP);else if(D.mipmaps.length>0)J.texParameteri(J.TEXTURE_CUBE_MAP,J.TEXTURE_MAX_LEVEL,D.mipmaps.length-1);$.unbindTexture()}else if(Y0){for(let l=0,s=r.length;l<s;l++){let X0=r[l],S=Z.get(X0),n=J.TEXTURE_2D;if(I.isWebGL3DRenderTarget||I.isWebGLArrayRenderTarget)n=I.isWebGL3DRenderTarget?J.TEXTURE_3D:J.TEXTURE_2D_ARRAY;if($.bindTexture(n,S.__webglTexture),XJ(n,X0),LJ(h.__webglFramebuffer,I,X0,J.COLOR_ATTACHMENT0+l,n,0),_(X0))k(n)}$.unbindTexture()}else{let l=J.TEXTURE_2D;if(I.isWebGL3DRenderTarget||I.isWebGLArrayRenderTarget)l=I.isWebGL3DRenderTarget?J.TEXTURE_3D:J.TEXTURE_2D_ARRAY;if($.bindTexture(l,e.__webglTexture),XJ(l,D),D.mipmaps.length>0)for(let s=0;s<D.mipmaps.length;s++)LJ(h.__webglFramebuffer[s],I,D,J.COLOR_ATTACHMENT0,l,s);else LJ(h.__webglFramebuffer,I,D,J.COLOR_ATTACHMENT0,l,0);if(_(D))k(l);else if(D.mipmaps.length>0)J.texParameteri(l,J.TEXTURE_MAX_LEVEL,D.mipmaps.length-1);$.unbindTexture()}if(I.depthBuffer)uJ(I)}function E8(I){let D=I.textures;for(let h=0,e=D.length;h<e;h++){let r=D[h];if(_(r)&&r.mipmapsAutoUpdate===!0){let W0=C(I),Y0=Z.get(r).__webglTexture;$.bindTexture(W0,Y0),k(W0),$.unbindTexture()}}}let JJ=[];function zJ(I){if(I.samples>0){if(ZJ(I)===!1){let{textures:D,width:h,height:e}=I,r=J.COLOR_BUFFER_BIT,W0=I.stencilBuffer?J.DEPTH_STENCIL_ATTACHMENT:J.DEPTH_ATTACHMENT,Y0=Z.get(I),l=D.length>1;if(l)for(let X0=0;X0<D.length;X0++)$.bindFramebuffer(J.FRAMEBUFFER,Y0.__webglMultisampledFramebuffer),J.framebufferRenderbuffer(J.FRAMEBUFFER,J.COLOR_ATTACHMENT0+X0,J.RENDERBUFFER,null),$.bindFramebuffer(J.FRAMEBUFFER,Y0.__webglFramebuffer),J.framebufferTexture2D(J.DRAW_FRAMEBUFFER,J.COLOR_ATTACHMENT0+X0,J.TEXTURE_2D,null,0);if($.bindFramebuffer(J.READ_FRAMEBUFFER,Y0.__webglMultisampledFramebuffer),I.texture.mipmaps.length>0)$.bindFramebuffer(J.DRAW_FRAMEBUFFER,Y0.__webglFramebuffer[0]);else $.bindFramebuffer(J.DRAW_FRAMEBUFFER,Y0.__webglFramebuffer);for(let X0=0;X0<D.length;X0++){if(I.resolveDepthBuffer){if(I.depthBuffer)r|=J.DEPTH_BUFFER_BIT;if(I.stencilBuffer&&I.resolveStencilBuffer)r|=J.STENCIL_BUFFER_BIT}if(l){J.framebufferRenderbuffer(J.READ_FRAMEBUFFER,J.COLOR_ATTACHMENT0,J.RENDERBUFFER,Y0.__webglColorRenderbuffer[X0]);let S=Z.get(D[X0]).__webglTexture;J.framebufferTexture2D(J.DRAW_FRAMEBUFFER,J.COLOR_ATTACHMENT0,J.TEXTURE_2D,S,0)}if(J.blitFramebuffer(0,0,h,e,0,0,h,e,r,J.NEAREST),Y===!0){if(JJ.length=0,JJ.push(J.COLOR_ATTACHMENT0+X0),I.depthBuffer&&I.storeMultisampledDepthBuffer===!1)JJ.push(W0);J.invalidateFramebuffer(J.READ_FRAMEBUFFER,JJ)}}if($.bindFramebuffer(J.READ_FRAMEBUFFER,null),$.bindFramebuffer(J.DRAW_FRAMEBUFFER,null),l)for(let X0=0;X0<D.length;X0++){$.bindFramebuffer(J.FRAMEBUFFER,Y0.__webglMultisampledFramebuffer),J.framebufferRenderbuffer(J.FRAMEBUFFER,J.COLOR_ATTACHMENT0+X0,J.RENDERBUFFER,Y0.__webglColorRenderbuffer[X0]);let S=Z.get(D[X0]).__webglTexture;$.bindFramebuffer(J.FRAMEBUFFER,Y0.__webglFramebuffer),J.framebufferTexture2D(J.DRAW_FRAMEBUFFER,J.COLOR_ATTACHMENT0+X0,J.TEXTURE_2D,S,0)}$.bindFramebuffer(J.DRAW_FRAMEBUFFER,Y0.__webglMultisampledFramebuffer)}else if(I.depthBuffer&&I.storeMultisampledDepthBuffer===!1&&Y){let D=I.stencilBuffer?J.DEPTH_STENCIL_ATTACHMENT:J.DEPTH_ATTACHMENT;J.invalidateFramebuffer(J.DRAW_FRAMEBUFFER,[D])}}}function E0(I){return Math.min(W.maxSamples,I.samples)}function ZJ(I){let D=Z.get(I);return I.samples>0&&Q.has("WEBGL_multisampled_render_to_texture")===!0&&D.__useRenderToTexture!==!1}function S0(I){let D=X.render.frame;if(G.get(I)!==D)G.set(I,D),I.update()}function h0(I,D){let{colorSpace:h,format:e,type:r}=I;if(I.isCompressedTexture===!0||I.isVideoTexture===!0)return D;if(h!==tJ&&h!==C9)if(g0.getTransfer(h)===e0){if(e!==p8||r!==D8)C0("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType.")}else j0("WebGLTextures: Unsupported texture color space:",h);return D}function SJ(I){if(typeof HTMLImageElement!=="undefined"&&I instanceof HTMLImageElement)U.width=I.naturalWidth||I.width,U.height=I.naturalHeight||I.height;else if(typeof VideoFrame!=="undefined"&&I instanceof VideoFrame)U.width=I.displayWidth,U.height=I.displayHeight;else U.width=I.width,U.height=I.height;return U}this.allocateTextureUnit=o,this.resetTextureUnits=t,this.getTextureUnits=$0,this.setTextureUnits=z0,this.setTexture2D=k0,this.setTexture2DArray=A0,this.setTexture3D=T0,this.setTextureCube=B0,this.rebindTextures=G8,this.setupRenderTarget=y,this.updateRenderTargetMipmap=E8,this.updateMultisampleRenderTarget=zJ,this.setupDepthRenderbuffer=uJ,this.setupFrameBufferTexture=LJ,this.useMultisampledRTT=ZJ,this.dispose=c}function CN(J,Q){function $(Z,W=C9){let K,X=g0.getTransfer(W);if(Z===D8)return J.UNSIGNED_BYTE;if(Z===F$)return J.UNSIGNED_SHORT_4_4_4_4;if(Z===O$)return J.UNSIGNED_SHORT_5_5_5_1;if(Z===PK)return J.UNSIGNED_INT_5_9_9_9_REV;if(Z===AK)return J.UNSIGNED_INT_10F_11F_11F_REV;if(Z===CK)return J.BYTE;if(Z===wK)return J.SHORT;if(Z===u7)return J.UNSIGNED_SHORT;if(Z===q$)return J.INT;if(Z===$9)return J.UNSIGNED_INT;if(Z===g8)return J.FLOAT;if(Z===PJ)return J.HALF_FLOAT;if(Z===TK)return J.ALPHA;if(Z===SK)return J.RGB;if(Z===p8)return J.RGBA;if(Z===X7)return J.DEPTH_COMPONENT;if(Z===Z9)return J.DEPTH_STENCIL;if(Z===jK)return J.RED;if(Z===R$)return J.RED_INTEGER;if(Z===I9)return J.RG;if(Z===L$)return J.RG_INTEGER;if(Z===D$)return J.RGBA_INTEGER;if(Z===a6||Z===r6||Z===t6||Z===e6)if(X===e0)if(K=Q.get("WEBGL_compressed_texture_s3tc_srgb"),K!==null){if(Z===a6)return K.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(Z===r6)return K.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(Z===t6)return K.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(Z===e6)return K.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(K=Q.get("WEBGL_compressed_texture_s3tc"),K!==null){if(Z===a6)return K.COMPRESSED_RGB_S3TC_DXT1_EXT;if(Z===r6)return K.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(Z===t6)return K.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(Z===e6)return K.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(Z===M$||Z===V$||Z===k$||Z===B$)if(K=Q.get("WEBGL_compressed_texture_pvrtc"),K!==null){if(Z===M$)return K.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(Z===V$)return K.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(Z===k$)return K.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(Z===B$)return K.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(Z===z$||Z===_$||Z===I$||Z===C$||Z===w$||Z===JQ||Z===P$)if(K=Q.get("WEBGL_compressed_texture_etc"),K!==null){if(Z===z$||Z===_$)return X===e0?K.COMPRESSED_SRGB8_ETC2:K.COMPRESSED_RGB8_ETC2;if(Z===I$)return X===e0?K.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:K.COMPRESSED_RGBA8_ETC2_EAC;if(Z===C$)return K.COMPRESSED_R11_EAC;if(Z===w$)return K.COMPRESSED_SIGNED_R11_EAC;if(Z===JQ)return K.COMPRESSED_RG11_EAC;if(Z===P$)return K.COMPRESSED_SIGNED_RG11_EAC}else return null;if(Z===A$||Z===T$||Z===S$||Z===j$||Z===v$||Z===y$||Z===h$||Z===f$||Z===b$||Z===x$||Z===g$||Z===p$||Z===m$||Z===l$)if(K=Q.get("WEBGL_compressed_texture_astc"),K!==null){if(Z===A$)return X===e0?K.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:K.COMPRESSED_RGBA_ASTC_4x4_KHR;if(Z===T$)return X===e0?K.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:K.COMPRESSED_RGBA_ASTC_5x4_KHR;if(Z===S$)return X===e0?K.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:K.COMPRESSED_RGBA_ASTC_5x5_KHR;if(Z===j$)return X===e0?K.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:K.COMPRESSED_RGBA_ASTC_6x5_KHR;if(Z===v$)return X===e0?K.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:K.COMPRESSED_RGBA_ASTC_6x6_KHR;if(Z===y$)return X===e0?K.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:K.COMPRESSED_RGBA_ASTC_8x5_KHR;if(Z===h$)return X===e0?K.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:K.COMPRESSED_RGBA_ASTC_8x6_KHR;if(Z===f$)return X===e0?K.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:K.COMPRESSED_RGBA_ASTC_8x8_KHR;if(Z===b$)return X===e0?K.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:K.COMPRESSED_RGBA_ASTC_10x5_KHR;if(Z===x$)return X===e0?K.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:K.COMPRESSED_RGBA_ASTC_10x6_KHR;if(Z===g$)return X===e0?K.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:K.COMPRESSED_RGBA_ASTC_10x8_KHR;if(Z===p$)return X===e0?K.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:K.COMPRESSED_RGBA_ASTC_10x10_KHR;if(Z===m$)return X===e0?K.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:K.COMPRESSED_RGBA_ASTC_12x10_KHR;if(Z===l$)return X===e0?K.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:K.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(Z===d$||Z===u$||Z===c$)if(K=Q.get("EXT_texture_compression_bptc"),K!==null){if(Z===d$)return X===e0?K.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:K.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(Z===u$)return K.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(Z===c$)return K.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(Z===n$||Z===s$||Z===QQ||Z===i$)if(K=Q.get("EXT_texture_compression_rgtc"),K!==null){if(Z===n$)return K.COMPRESSED_RED_RGTC1_EXT;if(Z===s$)return K.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(Z===QQ)return K.COMPRESSED_RED_GREEN_RGTC2_EXT;if(Z===i$)return K.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;if(Z===_9)return J.UNSIGNED_INT_24_8;return J[Z]!==void 0?J[Z]:null}return{convert:$}}var wN=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,PN=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`;class hX{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(J,Q){if(this.texture===null){let $=new DQ(J.texture);if(J.depthNear!==Q.depthNear||J.depthFar!==Q.depthFar)this.depthNear=J.depthNear,this.depthFar=J.depthFar;this.texture=$}}getMesh(J){if(this.texture!==null){if(this.mesh===null){let Q=J.cameras[0].viewport,$=new NJ({vertexShader:wN,fragmentShader:PN,uniforms:{depthColor:{value:this.texture},depthWidth:{value:Q.z},depthHeight:{value:Q.w}}});this.mesh=new r0(new H8(20,20),$)}}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}}class fX extends m8{constructor(J,Q){super();let $=this,Z=null,W=1,K=null,X="local-floor",H=1,Y=null,U=null,G=null,E=null,N=null,F=null,L=typeof XRWebGLBinding!=="undefined",V=new hX,q={},O=Q.getContextAttributes(),z=null,_=null,k=[],C=[],w=new L0,R=null,B=null,T=new wJ;T.viewport=new a0;let p=new wJ;p.viewport=new a0;let A=[T,p],g=new kZ,i=null,P=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(o){let Q0=k[o];if(Q0===void 0)Q0=new s7,k[o]=Q0;return Q0.getTargetRaySpace()},this.getControllerGrip=function(o){let Q0=k[o];if(Q0===void 0)Q0=new s7,k[o]=Q0;return Q0.getGripSpace()},this.getHand=function(o){let Q0=k[o];if(Q0===void 0)Q0=new s7,k[o]=Q0;return Q0.getHandSpace()};function c(o){let Q0=C.indexOf(o.inputSource);if(Q0===-1)return;let k0=k[Q0];if(k0!==void 0)k0.update(o.inputSource,o.frame,Y||K),k0.dispatchEvent({type:o.type,data:o.inputSource})}function a(){Z.removeEventListener("select",c),Z.removeEventListener("selectstart",c),Z.removeEventListener("selectend",c),Z.removeEventListener("squeeze",c),Z.removeEventListener("squeezestart",c),Z.removeEventListener("squeezeend",c),Z.removeEventListener("end",a),Z.removeEventListener("inputsourceschange",x);for(let o=0;o<k.length;o++){let Q0=C[o];if(Q0===null)continue;C[o]=null,k[o].disconnect(Q0)}i=null,P=null,V.reset();for(let o in q)delete q[o];if(J.setRenderTarget(z),N=null,E=null,G=null,Z=null,_=null,z0.stop(),$.isPresenting=!1,J.setPixelRatio(R),J.setSize(w.width,w.height,!1),B!==null){let o=B.camera;o.fov=B.fov,o.zoom=B.zoom,o.updateProjectionMatrix(),B=null}$.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(o){if(W=o,$.isPresenting===!0)C0("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(o){if(X=o,$.isPresenting===!0)C0("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return Y||K},this.setReferenceSpace=function(o){Y=o},this.getBaseLayer=function(){return E!==null?E:N},this.getBinding=function(){if(G===null&&L)G=new XRWebGLBinding(Z,Q);return G},this.getFrame=function(){return F},this.getSession=function(){return Z},this.setSession=async function(o){if(Z=o,Z!==null){if(z=J.getRenderTarget(),Z.addEventListener("select",c),Z.addEventListener("selectstart",c),Z.addEventListener("selectend",c),Z.addEventListener("squeeze",c),Z.addEventListener("squeezestart",c),Z.addEventListener("squeezeend",c),Z.addEventListener("end",a),Z.addEventListener("inputsourceschange",x),O.xrCompatible!==!0)await Q.makeXRCompatible();if(R=J.getPixelRatio(),J.getSize(w),!(L&&("createProjectionLayer"in XRWebGLBinding.prototype))){let k0={antialias:O.antialias,alpha:!0,depth:O.depth,stencil:O.stencil,framebufferScaleFactor:W};N=new XRWebGLLayer(Z,Q,k0),Z.updateRenderState({baseLayer:N}),J.setPixelRatio(1),J.setSize(N.framebufferWidth,N.framebufferHeight,!1),_=new VJ(N.framebufferWidth,N.framebufferHeight,{format:p8,type:D8,colorSpace:J.outputColorSpace,stencilBuffer:O.stencil,resolveDepthBuffer:N.ignoreDepthValues===!1,resolveStencilBuffer:N.ignoreDepthValues===!1,storeMultisampledDepthBuffer:N.ignoreDepthValues===!1,storeMultisampledStencilBuffer:N.ignoreDepthValues===!1})}else{let k0=null,A0=null,T0=null;if(O.depth)T0=O.stencil?Q.DEPTH24_STENCIL8:Q.DEPTH_COMPONENT24,k0=O.stencil?Z9:X7,A0=O.stencil?_9:$9;let B0={colorFormat:Q.RGBA8,depthFormat:T0,scaleFactor:W};G=this.getBinding(),E=G.createProjectionLayer(B0),Z.updateRenderState({layers:[E]}),J.setPixelRatio(1),J.setSize(E.textureWidth,E.textureHeight,!1),_=new VJ(E.textureWidth,E.textureHeight,{format:p8,type:D8,depthTexture:new W9(E.textureWidth,E.textureHeight,A0,void 0,void 0,void 0,void 0,void 0,void 0,k0),stencilBuffer:O.stencil,colorSpace:J.outputColorSpace,samples:O.antialias?4:0,resolveDepthBuffer:E.ignoreDepthValues===!1,resolveStencilBuffer:E.ignoreDepthValues===!1,storeMultisampledDepthBuffer:E.ignoreDepthValues===!1,storeMultisampledStencilBuffer:E.ignoreDepthValues===!1})}_.isXRRenderTarget=!0,this.setFoveation(H),Y=null,K=await Z.requestReferenceSpace(X),z0.setContext(Z),z0.start(),$.isPresenting=!0,$.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(Z!==null)return Z.environmentBlendMode},this.getDepthTexture=function(){return V.getDepthTexture()};function x(o){for(let Q0=0;Q0<o.removed.length;Q0++){let k0=o.removed[Q0],A0=C.indexOf(k0);if(A0>=0)C[A0]=null,k[A0].disconnect(k0)}for(let Q0=0;Q0<o.added.length;Q0++){let k0=o.added[Q0],A0=C.indexOf(k0);if(A0===-1){for(let B0=0;B0<k.length;B0++)if(B0>=C.length){C.push(k0),A0=B0;break}else if(C[B0]===null){C[B0]=k0,A0=B0;break}if(A0===-1)break}let T0=k[A0];if(T0)T0.connect(k0)}}function K0(o,Q0){if(Q0===null)o.matrixWorld.copy(o.matrix);else o.matrixWorld.multiplyMatrices(Q0.matrixWorld,o.matrix);o.matrixWorldInverse.copy(o.matrixWorld).invert()}this.updateCamera=function(o){if(Z===null)return;let{near:Q0,far:k0}=o;if(V.texture!==null){if(V.depthNear>0)Q0=V.depthNear;if(V.depthFar>0)k0=V.depthFar}if(g.near=p.near=T.near=Q0,g.far=p.far=T.far=k0,i!==g.near||P!==g.far)Z.updateRenderState({depthNear:g.near,depthFar:g.far}),i=g.near,P=g.far;g.layers.mask=o.layers.mask|6,T.layers.mask=g.layers.mask&-5,p.layers.mask=g.layers.mask&-3;let A0=o.parent,T0=g.cameras;K0(g,A0);for(let B0=0;B0<T0.length;B0++)K0(T0[B0],A0);if(g.projectionMatrix.copy(T.projectionMatrix),g.projectionMatrixInverse.copy(T.projectionMatrixInverse),B===null&&o.isPerspectiveCamera)B={camera:o,fov:o.fov,zoom:o.zoom};u(o,g,A0)};function u(o,Q0,k0){if(k0===null)o.matrix.copy(Q0.matrixWorld);else o.matrix.copy(k0.matrixWorld),o.matrix.invert(),o.matrix.multiply(Q0.matrixWorld);if(o.matrix.decompose(o.position,o.quaternion,o.scale),o.updateMatrixWorld(!0),o.projectionMatrix.copy(Q0.projectionMatrix),o.projectionMatrixInverse.copy(Q0.projectionMatrixInverse),o.isPerspectiveCamera)o.fov=V9*2*Math.atan(1/o.projectionMatrix.elements[5]),o.zoom=1}this.getCamera=function(){return g},this.getFoveation=function(){if(E===null&&N===null)return;return H},this.setFoveation=function(o){if(H=o,E!==null)E.fixedFoveation=o;if(N!==null&&N.fixedFoveation!==void 0)N.fixedFoveation=o},this.hasDepthSensing=function(){return V.texture!==null},this.getDepthSensingMesh=function(){return V.getMesh(g)},this.getCameraTexture=function(o){return q[o]};let t=null;function $0(o,Q0){if(U=Q0.getViewerPose(Y||K),F=Q0,U!==null){let k0=U.views;if(N!==null)J.setRenderTargetFramebuffer(_,N.framebuffer),J.setRenderTarget(_);let A0=!1;if(k0.length!==g.cameras.length)g.cameras.length=0,A0=!0;for(let l0=0;l0<k0.length;l0++){let b0=k0[l0],XJ=null;if(N!==null)XJ=N.getViewport(b0);else{let qJ=G.getViewSubImage(E,b0);if(XJ=qJ.viewport,l0===0)J.setRenderTargetTextures(_,qJ.colorTexture,qJ.depthStencilTexture),J.setRenderTarget(_)}let n0=A[l0];if(n0===void 0)n0=new wJ,n0.layers.enable(l0),n0.viewport=new a0,A[l0]=n0;if(n0.matrix.fromArray(b0.transform.matrix),n0.matrix.decompose(n0.position,n0.quaternion,n0.scale),n0.projectionMatrix.fromArray(b0.projectionMatrix),n0.projectionMatrixInverse.copy(n0.projectionMatrix).invert(),n0.viewport.set(XJ.x,XJ.y,XJ.width,XJ.height),l0===0)g.matrix.copy(n0.matrix),g.matrix.decompose(g.position,g.quaternion,g.scale);if(A0===!0)g.cameras.push(n0)}let T0=Z.enabledFeatures;if(T0&&T0.includes("depth-sensing")&&Z.depthUsage=="gpu-optimized"&&L){G=$.getBinding();let l0=G.getDepthInformation(k0[0]);if(l0&&l0.isValid&&l0.texture)V.init(l0,Z.renderState)}if(T0&&T0.includes("camera-access")&&L){J.state.unbindTexture(),G=$.getBinding();for(let l0=0;l0<k0.length;l0++){let b0=k0[l0].camera;if(b0){let XJ=q[b0];if(!XJ)XJ=new DQ,q[b0]=XJ;let n0=G.getCameraImage(b0);XJ.sourceTexture=n0}}}}for(let k0=0;k0<k.length;k0++){let A0=C[k0],T0=k[k0];if(A0!==null&&T0!==void 0)T0.update(A0,Q0,Y||K)}if(t)t(o,Q0);if(Q0.detectedPlanes)$.dispatchEvent({type:"planesdetected",data:Q0});F=null}let z0=new VX;z0.setAnimationLoop($0),this.setAnimationLoop=function(o){t=o},this.dispose=function(){}}}var AN=new v0,bX=new y0;bX.set(-1,0,0,0,1,0,0,0,1);function TN(J,Q){function $(q,O){if(q.matrixAutoUpdate===!0)q.updateMatrix();O.value.copy(q.matrix)}function Z(q,O){if(O.color.getRGB(q.fogColor.value,EZ(J)),O.isFog)q.fogNear.value=O.near,q.fogFar.value=O.far;else if(O.isFogExp2)q.fogDensity.value=O.density}function W(q,O,z,_,k){if(O.isNodeMaterial)O.uniformsNeedUpdate=!1;else if(O.isMeshBasicMaterial)K(q,O);else if(O.isMeshLambertMaterial){if(K(q,O),O.envMap)q.envMapIntensity.value=O.envMapIntensity}else if(O.isMeshToonMaterial)K(q,O),E(q,O);else if(O.isMeshPhongMaterial){if(K(q,O),G(q,O),O.envMap)q.envMapIntensity.value=O.envMapIntensity}else if(O.isMeshStandardMaterial){if(K(q,O),N(q,O),O.isMeshPhysicalMaterial)F(q,O,k)}else if(O.isMeshMatcapMaterial)K(q,O),L(q,O);else if(O.isMeshDepthMaterial)K(q,O);else if(O.isMeshDistanceMaterial)K(q,O),V(q,O);else if(O.isMeshNormalMaterial)K(q,O);else if(O.isLineBasicMaterial){if(X(q,O),O.isLineDashedMaterial)H(q,O)}else if(O.isPointsMaterial)Y(q,O,z,_);else if(O.isSpriteMaterial)U(q,O);else if(O.isShadowMaterial)q.color.value.copy(O.color),q.opacity.value=O.opacity;else if(O.isShaderMaterial)O.uniformsNeedUpdate=!1}function K(q,O){if(q.opacity.value=O.opacity,O.color)q.diffuse.value.copy(O.color);if(O.emissive)q.emissive.value.copy(O.emissive).multiplyScalar(O.emissiveIntensity);if(O.map)q.map.value=O.map,$(O.map,q.mapTransform);if(O.alphaMap)q.alphaMap.value=O.alphaMap,$(O.alphaMap,q.alphaMapTransform);if(O.bumpMap){if(q.bumpMap.value=O.bumpMap,$(O.bumpMap,q.bumpMapTransform),q.bumpScale.value=O.bumpScale,O.side===cJ)q.bumpScale.value*=-1}if(O.normalMap){if(q.normalMap.value=O.normalMap,$(O.normalMap,q.normalMapTransform),q.normalScale.value.copy(O.normalScale),O.side===cJ)q.normalScale.value.negate()}if(O.displacementMap)q.displacementMap.value=O.displacementMap,$(O.displacementMap,q.displacementMapTransform),q.displacementScale.value=O.displacementScale,q.displacementBias.value=O.displacementBias;if(O.emissiveMap)q.emissiveMap.value=O.emissiveMap,$(O.emissiveMap,q.emissiveMapTransform);if(O.specularMap)q.specularMap.value=O.specularMap,$(O.specularMap,q.specularMapTransform);if(O.alphaTest>0)q.alphaTest.value=O.alphaTest;let z=Q.get(O),_=z.envMap,k=z.envMapRotation;if(_){if(q.envMap.value=_,q.envMapRotation.value.setFromMatrix4(AN.makeRotationFromEuler(k)).transpose(),_.isCubeTexture&&_.isRenderTargetTexture===!1)q.envMapRotation.value.premultiply(bX);q.reflectivity.value=O.reflectivity,q.ior.value=O.ior,q.refractionRatio.value=O.refractionRatio}if(O.lightMap)q.lightMap.value=O.lightMap,q.lightMapIntensity.value=O.lightMapIntensity,$(O.lightMap,q.lightMapTransform);if(O.aoMap)q.aoMap.value=O.aoMap,q.aoMapIntensity.value=O.aoMapIntensity,$(O.aoMap,q.aoMapTransform)}function X(q,O){if(q.diffuse.value.copy(O.color),q.opacity.value=O.opacity,O.map)q.map.value=O.map,$(O.map,q.mapTransform)}function H(q,O){q.dashSize.value=O.dashSize,q.totalSize.value=O.dashSize+O.gapSize,q.scale.value=O.scale}function Y(q,O,z,_){if(q.diffuse.value.copy(O.color),q.opacity.value=O.opacity,q.size.value=O.size*z,q.scale.value=_*0.5,O.map)q.map.value=O.map,$(O.map,q.uvTransform);if(O.alphaMap)q.alphaMap.value=O.alphaMap,$(O.alphaMap,q.alphaMapTransform);if(O.alphaTest>0)q.alphaTest.value=O.alphaTest}function U(q,O){if(q.diffuse.value.copy(O.color),q.opacity.value=O.opacity,q.rotation.value=O.rotation,O.map)q.map.value=O.map,$(O.map,q.mapTransform);if(O.alphaMap)q.alphaMap.value=O.alphaMap,$(O.alphaMap,q.alphaMapTransform);if(O.alphaTest>0)q.alphaTest.value=O.alphaTest}function G(q,O){q.specular.value.copy(O.specular),q.shininess.value=Math.max(O.shininess,0.0001)}function E(q,O){if(O.gradientMap)q.gradientMap.value=O.gradientMap}function N(q,O){if(q.metalness.value=O.metalness,O.metalnessMap)q.metalnessMap.value=O.metalnessMap,$(O.metalnessMap,q.metalnessMapTransform);if(q.roughness.value=O.roughness,O.roughnessMap)q.roughnessMap.value=O.roughnessMap,$(O.roughnessMap,q.roughnessMapTransform);if(O.envMap)q.envMapIntensity.value=O.envMapIntensity}function F(q,O,z){if(q.ior.value=O.ior,O.diffuseRoughness>0){if(q.diffuseRoughness.value=O.diffuseRoughness,O.diffuseRoughnessMap)q.diffuseRoughnessMap.value=O.diffuseRoughnessMap,$(O.diffuseRoughnessMap,q.diffuseRoughnessMapTransform)}if(O.sheen>0){if(q.sheenColor.value.copy(O.sheenColor).multiplyScalar(O.sheen),q.sheenRoughness.value=O.sheenRoughness,O.sheenColorMap)q.sheenColorMap.value=O.sheenColorMap,$(O.sheenColorMap,q.sheenColorMapTransform);if(O.sheenRoughnessMap)q.sheenRoughnessMap.value=O.sheenRoughnessMap,$(O.sheenRoughnessMap,q.sheenRoughnessMapTransform)}if(O.clearcoat>0){if(q.clearcoat.value=O.clearcoat,q.clearcoatRoughness.value=O.clearcoatRoughness,O.clearcoatMap)q.clearcoatMap.value=O.clearcoatMap,$(O.clearcoatMap,q.clearcoatMapTransform);if(O.clearcoatRoughnessMap)q.clearcoatRoughnessMap.value=O.clearcoatRoughnessMap,$(O.clearcoatRoughnessMap,q.clearcoatRoughnessMapTransform);if(O.clearcoatNormalMap){if(q.clearcoatNormalMap.value=O.clearcoatNormalMap,$(O.clearcoatNormalMap,q.clearcoatNormalMapTransform),q.clearcoatNormalScale.value.copy(O.clearcoatNormalScale),O.side===cJ)q.clearcoatNormalScale.value.negate()}}if(O.dispersion>0)q.dispersion.value=O.dispersion;if(O.retroreflectivity>0)q.retroreflectivity.value=O.retroreflectivity;if(O.iridescence>0){if(q.iridescence.value=O.iridescence,q.iridescenceIOR.value=O.iridescenceIOR,q.iridescenceThicknessMinimum.value=O.iridescenceThicknessMinimum,q.iridescenceThicknessMaximum.value=O.iridescenceThicknessMaximum,O.iridescenceMap)q.iridescenceMap.value=O.iridescenceMap,$(O.iridescenceMap,q.iridescenceMapTransform);if(O.iridescenceThicknessMap)q.iridescenceThicknessMap.value=O.iridescenceThicknessMap,$(O.iridescenceThicknessMap,q.iridescenceThicknessMapTransform)}if(O.transmission>0){if(q.transmission.value=O.transmission,q.transmissionSamplerMap.value=z.texture,q.transmissionSamplerSize.value.set(z.width,z.height),O.transmissionMap)q.transmissionMap.value=O.transmissionMap,$(O.transmissionMap,q.transmissionMapTransform);if(q.thickness.value=O.thickness,O.thicknessMap)q.thicknessMap.value=O.thicknessMap,$(O.thicknessMap,q.thicknessMapTransform);q.attenuationDistance.value=O.attenuationDistance,q.attenuationColor.value.copy(O.attenuationColor)}if(O.anisotropy>0){if(q.anisotropyVector.value.set(O.anisotropy*Math.cos(O.anisotropyRotation),O.anisotropy*Math.sin(O.anisotropyRotation)),O.anisotropyMap)q.anisotropyMap.value=O.anisotropyMap,$(O.anisotropyMap,q.anisotropyMapTransform)}if(q.specularIntensity.value=O.specularIntensity,q.specularColor.value.copy(O.specularColor),O.specularColorMap)q.specularColorMap.value=O.specularColorMap,$(O.specularColorMap,q.specularColorMapTransform);if(O.specularIntensityMap)q.specularIntensityMap.value=O.specularIntensityMap,$(O.specularIntensityMap,q.specularIntensityMapTransform)}function L(q,O){if(O.matcap)q.matcap.value=O.matcap}function V(q,O){let z=Q.get(O).light;q.referencePosition.value.setFromMatrixPosition(z.matrixWorld),q.nearDistance.value=z.shadow.camera.near,q.farDistance.value=z.shadow.camera.far}return{refreshFogUniforms:Z,refreshMaterialUniforms:W}}function SN(J,Q,$,Z){let W={},K={};function X(z,_){let k=_.program;Z.uniformBlockBinding(z,k,W[z.id])}function H(z,_){let k=W[z.id];if(k===void 0)L(z),k=Y(z),W[z.id]=k,z.addEventListener("dispose",q);let C=_.program;Z.updateUBOMapping(z,C);let w=Q.render.frame;if(K[z.id]!==w)U(z),K[z.id]=w}function Y(z){let _=J.createBuffer(),k=z.__size,C=z.usage;return J.bindBuffer(J.UNIFORM_BUFFER,_),J.bufferData(J.UNIFORM_BUFFER,k,C),J.bindBuffer(J.UNIFORM_BUFFER,null),_}function U(z){let _=W[z.id],k=z.uniforms,C=z.__cache;J.bindBuffer(J.UNIFORM_BUFFER,_);for(let w=0,R=k.length;w<R;w++){let B=k[w];if(Array.isArray(B))for(let T=0,p=B.length;T<p;T++)G(B[T],w,T,C);else G(B,w,0,C)}J.bindBuffer(J.UNIFORM_BUFFER,null)}function G(z,_,k,C){if(N(z,_,k,C)===!0){let{__offset:w,value:R}=z;if(Array.isArray(R)){let B=0;for(let T=0;T<R.length;T++){let p=R[T],A=V(p,!0);E(p,z.__data,B),B+=A.storage/Float32Array.BYTES_PER_ELEMENT}}else E(R,z.__data,0);J.bufferSubData(J.UNIFORM_BUFFER,w,z.__data)}}function E(z,_,k){if(typeof z==="number"||typeof z==="boolean")_[k]=z;else if(z.isMatrix3)_[k]=z.elements[0],_[k+1]=z.elements[1],_[k+2]=z.elements[2],_[k+3]=0,_[k+4]=z.elements[3],_[k+5]=z.elements[4],_[k+6]=z.elements[5],_[k+7]=0,_[k+8]=z.elements[6],_[k+9]=z.elements[7],_[k+10]=z.elements[8],_[k+11]=0;else if(ArrayBuffer.isView(z))_.set(z.subarray(0,_.length-k),k);else z.toArray(_,k)}function N(z,_,k,C){let w=z.value,R=_+"_"+k;if(Array.isArray(w)){if(C[R]===void 0)C[R]=[];let B=C[R],T=!1;for(let p=0;p<w.length;p++)if(F(w[p],B,p)===!0)T=!0;return T}return F(w,C,R)}function F(z,_,k){if(_[k]===void 0){if(typeof z==="number"||typeof z==="boolean")_[k]=z;else if(ArrayBuffer.isView(z))_[k]=z.slice();else _[k]=z.clone();return!0}else{let C=_[k];if(typeof z==="number"||typeof z==="boolean"){if(C!==z)return _[k]=z,!0}else if(ArrayBuffer.isView(z))return!0;else if(C.equals(z)===!1)return C.copy(z),!0}return!1}function L(z){let _=z.uniforms,k=0,C=16;for(let R=0,B=_.length;R<B;R++){let T=Array.isArray(_[R])?_[R]:[_[R]];for(let p=0,A=T.length;p<A;p++){let g=T[p],i=Array.isArray(g.value)?g.value:[g.value],P=Array.isArray(_[R])||Array.isArray(g.value),c=k;for(let x=0,K0=i.length;x<K0;x++){let u=i[x],t=V(u,P),$0=k%C,z0=$0%t.boundary,o=$0+z0;if(k+=z0,o!==0&&C-o<t.storage)k+=C-o;if(x===0)c=k;k+=t.storage}let a=g.type==="int"?Int32Array:g.type==="uint"?Uint32Array:Float32Array;g.__data=new a((k-c)/Float32Array.BYTES_PER_ELEMENT),g.__offset=c}}let w=k%C;if(w>0)k+=C-w;return z.__size=k,z.__cache={},this}function V(z,_){let k={boundary:0,storage:0};if(typeof z==="number"||typeof z==="boolean")k.boundary=4,k.storage=4;else if(z.isVector2)k.boundary=8,k.storage=8;else if(z.isVector3||z.isColor)k.boundary=16,k.storage=12;else if(z.isVector4)k.boundary=16,k.storage=16;else if(z.isMatrix3)k.boundary=16,k.storage=48;else if(z.isMatrix4)k.boundary=16,k.storage=64;else if(z.isTexture)C0("WebGLRenderer: Texture samplers can not be part of an uniforms group.");else if(ArrayBuffer.isView(z))k.boundary=16,k.storage=z.byteLength;else C0("WebGLRenderer: Unsupported uniform value type.",z);if(_===!0)k.boundary=16,k.storage=Math.ceil(k.storage/16)*16;return k}function q(z){let _=z.target;_.removeEventListener("dispose",q),J.deleteBuffer(W[_.id]),delete W[_.id],delete K[_.id]}function O(){for(let z in W)J.deleteBuffer(W[z]);W={},K={}}return{bind:X,update:H,dispose:O}}var jN=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),_8=null;function vN(){if(_8===null)_8=new a7(jN,16,16,I9,PJ),_8.name="DFG_LUT",_8.minFilter=fJ,_8.magFilter=fJ,_8.wrapS=W7,_8.wrapT=W7,_8.generateMipmaps=!1,_8.needsUpdate=!0;return _8}class PZ{constructor(J={}){let{canvas:Q=gK(),context:$=null,depth:Z=!0,stencil:W=!1,alpha:K=!1,antialias:X=!1,premultipliedAlpha:H=!0,preserveDrawingBuffer:Y=!1,powerPreference:U="default",failIfMajorPerformanceCaveat:G=!1,reversedDepthBuffer:E=!1,outputBufferType:N=D8}=J;this.isWebGLRenderer=!0;let F;if($!==null){if(typeof WebGLRenderingContext!=="undefined"&&$ instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");F=$.getContextAttributes().alpha}else F=K;let L=N,V=new Set([D$,L$,R$]),q=new Set([D8,$9,u7,_9,F$,O$]),O=new Uint32Array(4),z=new Int32Array(4),_={textures:[],min:[],max:[],resolution:[]},k=null,C=null,w=[],R=[],B=null;this.domElement=Q,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=W8,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let T=this,p=!1,A=null,g=null,i=null,P=null;this._outputColorSpace=M8;let c=0,a=0,x=null,K0=-1,u=null,t=new a0,$0=new a0,z0=null,o=new R0(0),Q0=0,k0=Q.width,A0=Q.height,T0=1,B0=null,t0=null,l0=new a0(0,0,k0,A0),b0=new a0(0,0,k0,A0),XJ=!1,n0=new k9,qJ=new NQ,RJ=!1,lJ=!1,oJ=new v0,LJ=new v,TJ=new a0,dJ={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},uJ=!1;function G8(){return x===null?T0:1}let y=$;function E8(M,j){return Q.getContext(M,j)}let JJ,zJ,E0,ZJ,S0,h0,SJ,I,D,h,e,r,W0,Y0,l,s,X0,S,n,d,J0,Z0,G0;try{let M={alpha:!0,depth:Z,stencil:W,antialias:X,premultipliedAlpha:H,preserveDrawingBuffer:Y,powerPreference:U,failIfMajorPerformanceCaveat:G};if("setAttribute"in Q)Q.setAttribute("data-engine",`three.js r${nW}`);if(Q.addEventListener("webglcontextlost",q0,!1),Q.addEventListener("webglcontextrestored",P0,!1),Q.addEventListener("webglcontextcreationerror",x0,!1),y===null){if(y=E8("webgl2",M),y===null)if(E8("webgl2"))throw new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes.");else throw new Error("THREE.WebGLRenderer: Error creating WebGL context.")}w0()}catch(M){throw Q.removeEventListener("webglcontextlost",q0,!1),Q.removeEventListener("webglcontextrestored",P0,!1),Q.removeEventListener("webglcontextcreationerror",x0,!1),j0("WebGLRenderer: "+M.message),M}function w0(){if(JJ=new u5(y),JJ.init(),J0=new CN(y,JJ),zJ=new v5(y,JJ,J,J0),E0=new _N(y,JJ),zJ.reversedDepthBuffer&&E)E0.buffers.depth.setReversed(!0);g=y.createFramebuffer(),i=y.createFramebuffer(),P=y.createFramebuffer(),ZJ=new s5(y),S0=new GN,h0=new IN(y,JJ,E0,S0,zJ,J0,ZJ),SJ=new d5(T),I=new oY(y),Z0=new S5(y,I),D=new c5(y,I,ZJ,Z0),h=new o5(y,D,I,Z0,ZJ),S=new i5(y,zJ,h0),l=new y5(S0),e=new UN(T,SJ,JJ,zJ,Z0,l),r=new TN(T,S0),W0=new NN,Y0=new DN(JJ),X0=new T5(T,SJ,E0,h,F,H),s=new zN(T,h,zJ),G0=new SN(y,ZJ,zJ,E0),n=new j5(y,JJ,ZJ),d=new n5(y,JJ,ZJ),ZJ.programs=e.programs,T.capabilities=zJ,T.extensions=JJ,T.properties=S0,T.renderLists=W0,T.shadowMap=s,T.state=E0,T.info=ZJ}if(L!==D8)B=new r5(L,Q.width,Q.height,X,Z,W);let I0=new fX(T,y);this.xr=I0,this.getContext=function(){return y},this.getContextAttributes=function(){return y.getContextAttributes()},this.forceContextLoss=function(){let M=JJ.get("WEBGL_lose_context");if(M)M.loseContext()},this.forceContextRestore=function(){let M=JJ.get("WEBGL_lose_context");if(M)M.restoreContext()},this.getPixelRatio=function(){return T0},this.setPixelRatio=function(M){if(M===void 0)return;T0=M,this.setSize(k0,A0,!1)},this.getSize=function(M){return M.set(k0,A0)},this.setSize=function(M,j,m=!0){if(I0.isPresenting){C0("WebGLRenderer: Can't change size while VR device is presenting.");return}if(k0=M,A0=j,Q.width=Math.floor(M*T0),Q.height=Math.floor(j*T0),m===!0)Q.style.width=M+"px",Q.style.height=j+"px";if(B!==null)B.setSize(Q.width,Q.height);this.setViewport(0,0,M,j)},this.getDrawingBufferSize=function(M){return M.set(k0*T0,A0*T0).floor()},this.setDrawingBufferSize=function(M,j,m){k0=M,A0=j,T0=m,Q.width=Math.floor(M*m),Q.height=Math.floor(j*m),this.setViewport(0,0,M,j)},this.setEffects=function(M){if(L===D8){j0("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(M){for(let j=0;j<M.length;j++)if(M[j].isOutputPass===!0){C0("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}B.setEffects(M||[])},this.getCurrentViewport=function(M){return M.copy(t)},this.getViewport=function(M){return M.copy(l0)},this.setViewport=function(M,j,m,f){if(M.isVector4)l0.set(M.x,M.y,M.z,M.w);else l0.set(M,j,m,f);E0.viewport(t.copy(l0).multiplyScalar(G8()).round())},this.getScissor=function(M){return M.copy(b0)},this.setScissor=function(M,j,m,f){if(M.isVector4)b0.set(M.x,M.y,M.z,M.w);else b0.set(M,j,m,f);E0.scissor($0.copy(b0).multiplyScalar(G8()).round())},this.getScissorTest=function(){return XJ},this.setScissorTest=function(M){E0.setScissorTest(XJ=M)},this.setOpaqueSort=function(M){B0=M},this.setTransparentSort=function(M){t0=M},this.getClearColor=function(M){return M.copy(X0.getClearColor())},this.setClearColor=function(){X0.setClearColor(...arguments)},this.getClearAlpha=function(){return X0.getClearAlpha()},this.setClearAlpha=function(){X0.setClearAlpha(...arguments)},this.clear=function(M=!0,j=!0,m=!0){let f=0;if(M){let b=!1;if(x!==null){let U0=x.texture.format;b=V.has(U0)}if(b){let U0=x.texture.type,D0=q.has(U0),H0=X0.getClearColor(),O0=X0.getClearAlpha(),_0=H0.r,f0=H0.g,u0=H0.b;if(D0)O[0]=_0,O[1]=f0,O[2]=u0,O[3]=O0,y.clearBufferuiv(y.COLOR,0,O);else z[0]=_0,z[1]=f0,z[2]=u0,z[3]=O0,y.clearBufferiv(y.COLOR,0,z)}else f|=y.COLOR_BUFFER_BIT}if(j)f|=y.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0);if(m)f|=y.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295);if(f!==0)y.clear(f)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(M){M.setRenderer(this),A=M},this.dispose=function(){Q.removeEventListener("webglcontextlost",q0,!1),Q.removeEventListener("webglcontextrestored",P0,!1),Q.removeEventListener("webglcontextcreationerror",x0,!1),X0.dispose(),W0.dispose(),Y0.dispose(),h0.dispose(),S0.dispose(),SJ.dispose(),h.dispose(),D.dispose(),Z0.dispose(),G0.dispose(),e.dispose(),I0.dispose(),I0.removeEventListener("sessionstart",iZ),I0.removeEventListener("sessionend",oZ),N9.stop()};function q0(M){M.preventDefault(),y7("WebGLRenderer: Context Lost."),p=!0}function P0(){y7("WebGLRenderer: Context Restored."),p=!1;let M=ZJ.autoReset,j=s.enabled,m=s.autoUpdate,f=s.needsUpdate,b=s.type;w0(),ZJ.autoReset=M,s.enabled=j,s.autoUpdate=m,s.needsUpdate=f,s.type=b}function x0(M){j0("WebGLRenderer: A WebGL context could not be created. Reason: ",M.statusMessage)}function F0(M){let j=M.target;j.removeEventListener("dispose",F0),QJ(j)}function QJ(M){_J(M),S0.remove(M)}function _J(M){let j=S0.get(M).programs;if(j!==void 0){if(j.forEach(function(m){e.releaseProgram(m)}),M.isShaderMaterial)e.releaseShaderCache(M)}}this.renderBufferDirect=function(M,j,m,f,b,U0){if(j===null)j=dJ;let D0=b.isMesh&&b.matrixWorld.determinantAffine()<0,H0=dH(M,j,m,f,b);E0.setMaterial(f,D0);let O0=m.index,_0=1;if(f.wireframe===!0){if(O0=D.getWireframeAttribute(m),O0===void 0)return;_0=2}let f0=m.drawRange,u0=m.attributes.position,M0=f0.start*_0,c0=(f0.start+f0.count)*_0;if(U0!==null)M0=Math.max(M0,U0.start*_0),c0=Math.min(c0,(U0.start+U0.count)*_0);if(O0!==null)M0=Math.max(M0,0),c0=Math.min(c0,O0.count);else if(u0!==void 0&&u0!==null)M0=Math.max(M0,0),c0=Math.min(c0,u0.count);let DJ=c0-M0;if(DJ<0||DJ===1/0)return;Z0.setup(b,f,H0,m,O0);let WJ,$J=n;if(O0!==null)WJ=I.get(O0),$J=d,$J.setIndex(WJ);if(b.isMesh)if(f.wireframe===!0)E0.setLineWidth(f.wireframeLinewidth*G8()),$J.setMode(y.LINES);else $J.setMode(y.TRIANGLES);else if(b.isLine){let jJ=f.linewidth;if(jJ===void 0)jJ=1;if(E0.setLineWidth(jJ*G8()),b.isLineSegments)$J.setMode(y.LINES);else if(b.isLineLoop)$J.setMode(y.LINE_LOOP);else $J.setMode(y.LINE_STRIP)}else if(b.isPoints)$J.setMode(y.POINTS);else if(b.isSprite)$J.setMode(y.TRIANGLES);if(b.isBatchedMesh)if(!JJ.get("WEBGL_multi_draw")){let{_multiDrawStarts:jJ,_multiDrawCounts:V0,_multiDrawCount:xJ}=b,i0=O0?I.get(O0).bytesPerElement:1,q9=S0.get(f).currentProgram.getUniforms();for(let vJ=0;vJ<xJ;vJ++)q9.setValue(y,"_gl_DrawID",vJ),$J.render(jJ[vJ]/i0,V0[vJ])}else $J.renderMultiDraw(b._multiDrawStarts,b._multiDrawCounts,b._multiDrawCount);else if(b.isInstancedMesh)$J.renderInstances(M0,DJ,b.count);else if(m.isInstancedBufferGeometry){let jJ=m._maxInstanceCount!==void 0?m._maxInstanceCount:1/0,V0=Math.min(m.instanceCount,jJ);$J.renderInstances(M0,DJ,V0)}else $J.render(M0,DJ)};function w8(M,j,m,f){if(A!==null&&M.isNodeMaterial)A.setObject(f,M);if(RJ===!0)l.setState(M,m,!1);if(M.transparent===!0&&M.side===nJ&&M.forceSinglePass===!1)M.side=cJ,M.needsUpdate=!0,M7(M,j,f),M.side=Q9,M.needsUpdate=!0,M7(M,j,f),M.side=nJ;else M7(M,j,f)}this.compile=function(M,j,m=null){if(m===null)m=M;if(A!==null)A.renderStart(M,j,m);if(C=Y0.get(m),C.init(j),R.push(C),m.traverseVisible(function(b){if(b.isLight&&b.layers.test(j.layers)){if(C.pushLight(b),b.castShadow)C.pushShadow(b)}}),M!==m)M.traverseVisible(function(b){if(b.isLight&&b.layers.test(j.layers)){if(C.pushLight(b),b.castShadow)C.pushShadow(b)}});if(C.setupLights(),A!==null)A.updateLights(C.state.lightsArray);if(lJ=this.localClippingEnabled,RJ=l.init(this.clippingPlanes,lJ),RJ===!0)l.setGlobalState(this.clippingPlanes,j);if(A!==null)s.render(C.state.shadowsArray,m,j);let f=new Set;if(M.traverse(function(b){if(!(b.isMesh||b.isPoints||b.isLine||b.isSprite))return;let U0=b.material;if(U0)if(Array.isArray(U0))for(let D0=0;D0<U0.length;D0++){let H0=U0[D0];w8(H0,m,j,b),f.add(H0)}else w8(U0,m,j,b),f.add(U0)}),C=R.pop(),A!==null)A.renderEnd();return f},this.compileAsync=function(M,j,m=null){let f=this.compile(M,j,m);return new Promise((b)=>{function U0(){if(f.forEach(function(D0){let O0=S0.get(D0).currentProgram;if(O0===void 0||O0.isReady())f.delete(D0)}),f.size===0){b(M);return}setTimeout(U0,10)}if(JJ.get("KHR_parallel_shader_compile")!==null)U0();else setTimeout(U0,10)})};let hQ=null;function mH(M){if(hQ)hQ(M)}function iZ(){N9.stop()}function oZ(){N9.start()}let N9=new VX;if(N9.setAnimationLoop(mH),typeof self!=="undefined")N9.setContext(self);this.setAnimationLoop=function(M){hQ=M,I0.setAnimationLoop(M),M===null?N9.stop():N9.start()},I0.addEventListener("sessionstart",iZ),I0.addEventListener("sessionend",oZ),this.render=function(M,j){if(j!==void 0&&j.isCamera!==!0){j0("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(p===!0)return;if(A!==null)A.renderStart(M,j);let m=I0.enabled===!0&&I0.isPresenting===!0,f=B!==null&&(x===null||m)&&B.begin(T,x);if(M.matrixWorldAutoUpdate===!0)M.updateMatrixWorld();if(j.parent===null&&j.matrixWorldAutoUpdate===!0)j.updateMatrixWorld();if(I0.enabled===!0&&I0.isPresenting===!0&&(B===null||B.isCompositing()===!1)){if(I0.cameraAutoUpdate===!0)I0.updateCamera(j);j=I0.getCamera()}if(M.isScene===!0)M.onBeforeRender(T,M,j,x);if(C=Y0.get(M,R.length),C.init(j),C.state.textureUnits=h0.getTextureUnits(),R.push(C),oJ.multiplyMatrices(j.projectionMatrix,j.matrixWorldInverse),j.isArrayCamera)qJ.setFromArrayCamera(j);else n0.setFromProjectionMatrix(oJ,ZZ,j.reversedDepth);if(lJ=this.localClippingEnabled,RJ=l.init(this.clippingPlanes,lJ),k=W0.get(M,w.length),k.init(),w.push(k),this.info.render.frame++,I0.enabled===!0&&I0.isPresenting===!0){let D0=T.xr.getDepthSensingMesh();if(D0!==null)fQ(D0,j,-1/0,T.sortObjects)}if(fQ(M,j,0,T.sortObjects),k.finish(),A!==null)A.updateLights(C.state.lightsArray);if(T.sortObjects===!0)k.sort(B0,t0);if(uJ=I0.enabled===!1||I0.isPresenting===!1||I0.hasDepthSensing()===!1,uJ)X0.addToRenderList(k,M);if(this.info.autoReset===!0)this.info.reset();if(RJ===!0)l.beginShadows();let b=C.state.shadowsArray;if(s.render(b,M,j),RJ===!0)l.endShadows();if((f&&B.hasRenderPass())===!1){let{opaque:D0,transmissive:H0}=k;if(C.setupLights(),j.isArrayCamera){let O0=j.cameras;if(H0.length>0)for(let _0=0,f0=O0.length;_0<f0;_0++){let u0=O0[_0];rZ(D0,H0,M,u0)}if(uJ)X0.render(M);for(let _0=0,f0=O0.length;_0<f0;_0++){let u0=O0[_0];aZ(k,M,u0,u0.viewport)}}else{if(H0.length>0)rZ(D0,H0,M,j);if(uJ)X0.render(M);aZ(k,M,j)}}if(x!==null&&a===0)h0.updateMultisampleRenderTarget(x),h0.updateRenderTargetMipmap(x);if(f)B.end(T);if(M.isScene===!0)M.onAfterRender(T,M,j);if(Z0.resetDefaultState(),K0=-1,u=null,R.pop(),R.length>0){if(C=R[R.length-1],h0.setTextureUnits(C.state.textureUnits),RJ===!0)l.setGlobalState(T.clippingPlanes,C.state.camera)}else C=null;if(w.pop(),w.length>0)k=w[w.length-1];else k=null;if(A!==null)A.renderEnd()};function fQ(M,j,m,f){if(M.visible===!1)return;if(M.layers.test(j.layers)){if(M.isGroup)m=M.renderOrder;else if(M.isLOD){if(M.autoUpdate===!0)M.update(j)}else if(M.isLight){if(C.pushLight(M),M.castShadow)C.pushShadow(M)}else if(M.isSprite){let D0=j.isArrayCamera?qJ:n0;if(!M.frustumCulled||M.intersectsFrustum(D0)){if(f)TJ.setFromMatrixPosition(M.matrixWorld).applyMatrix4(oJ);let H0=h.update(M),O0=M.material;if(O0.visible)k.push(M,H0,O0,m,TJ.z,null,j)}}else if(M.isMesh||M.isLine||M.isPoints){let D0=j.isArrayCamera?qJ:n0;if(!M.frustumCulled||M.intersectsFrustum(D0)){let H0=h.update(M),O0=M.material;if(f){if(M.boundingSphere!==void 0){if(M.boundingSphere===null)M.computeBoundingSphere();TJ.copy(M.boundingSphere.center)}else{if(H0.boundingSphere===null)H0.computeBoundingSphere();TJ.copy(H0.boundingSphere.center)}TJ.applyMatrix4(M.matrixWorld).applyMatrix4(oJ)}if(Array.isArray(O0)){let _0=H0.groups;for(let f0=0,u0=_0.length;f0<u0;f0++){let M0=_0[f0],c0=O0[M0.materialIndex];if(c0&&c0.visible)k.push(M,H0,c0,m,TJ.z,M0,j)}}else if(O0.visible)k.push(M,H0,O0,m,TJ.z,null,j)}}}let U0=M.children;for(let D0=0,H0=U0.length;D0<H0;D0++)fQ(U0[D0],j,m,f)}function aZ(M,j,m,f){let{opaque:b,transmissive:U0,transparent:D0}=M;if(C.setupLightsView(m),RJ===!0)l.setGlobalState(T.clippingPlanes,m);if(f)E0.viewport(t.copy(f));if(b.length>0)F6(b,j,m);if(U0.length>0)F6(U0,j,m);if(D0.length>0)F6(D0,j,m);E0.buffers.depth.setTest(!0),E0.buffers.depth.setMask(!0),E0.buffers.color.setMask(!0),E0.setPolygonOffset(!1)}function rZ(M,j,m,f){if((m.isScene===!0?m.overrideMaterial:null)!==null)return;if(C.state.transmissionRenderTarget[f.id]===void 0){let M0=JJ.has("EXT_color_buffer_half_float")||JJ.has("EXT_color_buffer_float");C.state.transmissionRenderTarget[f.id]=new VJ(1,1,{generateMipmaps:!0,type:M0?PJ:D8,minFilter:L8,samples:Math.max(4,zJ.samples),stencilBuffer:W,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:g0.workingColorSpace})}let U0=C.state.transmissionRenderTarget[f.id],D0=f.viewport||t;U0.setSize(D0.z*T.transmissionResolutionScale,D0.w*T.transmissionResolutionScale);let H0=T.getRenderTarget(),O0=T.getActiveCubeFace(),_0=T.getActiveMipmapLevel();if(T.setRenderTarget(U0),T.getClearColor(o),Q0=T.getClearAlpha(),Q0<1)T.setClearColor(16777215,0.5);if(T.clear(),uJ)X0.render(m);let f0=T.toneMapping;T.toneMapping=W8;let u0=f.viewport;if(f.viewport!==void 0)f.viewport=void 0;if(C.setupLightsView(f),RJ===!0)l.setGlobalState(T.clippingPlanes,f);if(F6(M,m,f),h0.updateMultisampleRenderTarget(U0),h0.updateRenderTargetMipmap(U0),JJ.has("WEBGL_multisampled_render_to_texture")===!1){let M0=!1;for(let c0=0,DJ=j.length;c0<DJ;c0++){let WJ=j[c0],{object:$J,geometry:jJ,material:V0,group:xJ}=WJ;if(V0.side===nJ&&$J.layers.test(f.layers)){let i0=V0.side;V0.side=cJ,V0.needsUpdate=!0,tZ($J,m,f,jJ,V0,xJ),V0.side=i0,V0.needsUpdate=!0,M0=!0}}if(M0===!0)h0.updateMultisampleRenderTarget(U0),h0.updateRenderTargetMipmap(U0)}if(T.setRenderTarget(H0,O0,_0),T.setClearColor(o,Q0),u0!==void 0)f.viewport=u0;T.toneMapping=f0}function F6(M,j,m){let f=j.isScene===!0?j.overrideMaterial:null;for(let b=0,U0=M.length;b<U0;b++){let D0=M[b],{object:H0,geometry:O0,group:_0}=D0,f0=D0.material;if(f0.allowOverride===!0&&f!==null)f0=f;if(H0.layers.test(m.layers))tZ(H0,j,m,O0,f0,_0)}}function tZ(M,j,m,f,b,U0){if(A!==null&&b.isNodeMaterial)A.setObject(M,b);if(M.onBeforeRender(T,j,m,f,b,U0),M.modelViewMatrix.multiplyMatrices(m.matrixWorldInverse,M.matrixWorld),M.normalMatrix.getNormalMatrix(M.modelViewMatrix),b.onBeforeRender(T,j,m,f,M,U0),b.transparent===!0&&b.side===nJ&&b.forceSinglePass===!1)b.side=cJ,b.needsUpdate=!0,T.renderBufferDirect(m,j,f,b,M,U0),b.side=Q9,b.needsUpdate=!0,T.renderBufferDirect(m,j,f,b,M,U0),b.side=nJ;else T.renderBufferDirect(m,j,f,b,M,U0);M.onAfterRender(T,j,m,f,b,U0)}function eZ(M){let j=0;for(let m of M)if(m.texture!==null)j++;return j}function M7(M,j,m){if(j.isScene!==!0)j=dJ;let f=S0.get(M),b=C.state.lights,U0=C.state.shadowsArray,D0=b.state.version,H0=e.getParameters(M,b.state,U0,j,m,C.state.lightProbeGridArray),O0=e.getProgramCacheKey(H0),_0=f.programs;f.environment=M.isMeshStandardMaterial||M.isMeshLambertMaterial||M.isMeshPhongMaterial?j.environment:null,f.fog=j.fog;let f0=M.isMeshStandardMaterial||M.isMeshLambertMaterial&&!M.envMap||M.isMeshPhongMaterial&&!M.envMap;if(f.envMap=SJ.get(M.envMap||f.environment,f0),f.envMapRotation=f.environment!==null&&M.envMap===null?j.environmentRotation:M.envMapRotation,_0===void 0)M.addEventListener("dispose",F0),_0=new Map,f.programs=_0,f.programVariants=new Map;let u0=_0.get(O0);if(u0!==void 0){if(f.currentProgram===u0&&f.lightsStateVersion===D0)return QW(M,H0),u0}else{if(H0.uniforms=e.getUniforms(M),A!==null&&M.isNodeMaterial)A.build(M,m,H0);M.onBeforeCompile(H0,T),u0=e.acquireProgram(H0,O0),_0.set(O0,u0),f.uniforms=H0.uniforms}let M0=f.uniforms;if(!M.isShaderMaterial&&!M.isRawShaderMaterial||M.clipping===!0)M0.clippingPlanes=l.uniform;if(QW(M,H0),f.needsLights=cH(M),f.lightsStateVersion=D0,f.needsLights)M0.ambientLightColor.value=b.state.ambient,M0.lightProbe.value=b.state.probe,M0.sunLights.value=b.state.sun,M0.sunLightShadows.value=b.state.sunShadow,M0.directionalLights.value=b.state.directional,M0.directionalLightShadows.value=b.state.directionalShadow,M0.spotLights.value=b.state.spot,M0.spotLightShadows.value=b.state.spotShadow,M0.rectAreaLights.value=b.state.rectArea,M0.ltc_1.value=b.state.rectAreaLTC1,M0.ltc_2.value=b.state.rectAreaLTC2,M0.pointLights.value=b.state.point,M0.pointLightShadows.value=b.state.pointShadow,M0.hemisphereLights.value=b.state.hemi,M0.sunShadowMatrix.value=b.state.sunShadowMatrix,M0.sunShadowCascade.value=b.state.sunShadowCascade,M0.directionalShadowMatrix.value=b.state.directionalShadowMatrix,M0.spotLightMatrix.value=b.state.spotLightMatrix,M0.spotLightMap.value=b.state.spotLightMap,M0.pointShadowMatrix.value=b.state.pointShadowMatrix;return f.numLightProbeGrids=eZ(C.state.lightProbeGridArray),f.currentProgram=u0,f.uniformsList=null,u0}function lH(M,j,m,f,b){let U0=S0.get(M),D0=U0.currentProgram.id+","+f+","+b,H0=U0.programVariants.get(D0);if(H0===void 0)H0=M7(M,j,m),U0.programVariants.set(D0,H0);else U0.currentProgram=H0,U0.uniformsList=null,U0.outputColorSpace=f,U0.toneMapping=b;return H0}function JW(M){if(M.uniformsList===null){let j=M.currentProgram.getUniforms();M.uniformsList=Y6.seqWithValue(j.seq,M.uniforms)}return M.uniformsList}function QW(M,j){let m=S0.get(M);m.outputColorSpace=j.outputColorSpace,m.batching=j.batching,m.batchingColor=j.batchingColor,m.instancing=j.instancing,m.instancingColor=j.instancingColor,m.instancingMorph=j.instancingMorph,m.skinning=j.skinning,m.morphTargets=j.morphTargets,m.morphNormals=j.morphNormals,m.morphColors=j.morphColors,m.morphTargetsCount=j.morphTargetsCount,m.numClippingPlanes=j.numClippingPlanes,m.numIntersection=j.numClipIntersection,m.vertexAlphas=j.vertexAlphas,m.vertexTangents=j.vertexTangents,m.toneMapping=j.toneMapping}function dH(M,j,m,f,b){if(j.isScene!==!0)j=dJ;h0.resetTextureUnits();let U0=j.fog,D0=f.isMeshStandardMaterial||f.isMeshLambertMaterial||f.isMeshPhongMaterial?j.environment:null,H0=x===null?T.outputColorSpace:x.isXRRenderTarget===!0?x.texture.colorSpace:g0.workingColorSpace,O0=f.isMeshStandardMaterial||f.isMeshLambertMaterial&&!f.envMap||f.isMeshPhongMaterial&&!f.envMap,_0=SJ.get(f.envMap||D0,O0),f0=f.vertexColors===!0&&!!m.attributes.color&&m.attributes.color.itemSize===4,u0=!!m.attributes.tangent&&(!!f.normalMap||f.anisotropy>0),M0=!!m.morphAttributes.position,c0=!!m.morphAttributes.normal,DJ=!!m.morphAttributes.color,WJ=W8;if(f.toneMapped){if(x===null||x.isXRRenderTarget===!0)WJ=T.toneMapping}let $J=m.morphAttributes.position||m.morphAttributes.normal||m.morphAttributes.color,jJ=$J!==void 0?$J.length:0,V0=S0.get(f),xJ=C.state.lights;if(RJ===!0){if(lJ===!0||M!==u){let HJ=M===u&&f.id===K0;l.setState(f,M,HJ)}}let i0=!1,q9=!1;if(f.version===V0.__version){if(V0.needsLights&&V0.lightsStateVersion!==xJ.state.version)i0=!0;else if(b.isBatchedMesh&&V0.batching===!1)i0=!0;else if(!b.isBatchedMesh&&V0.batching===!0)i0=!0;else if(b.isBatchedMesh&&V0.batchingColor===!0&&b._colorsTexture===null)i0=!0;else if(b.isBatchedMesh&&V0.batchingColor===!1&&b._colorsTexture!==null)i0=!0;else if(b.isInstancedMesh&&V0.instancing===!1)i0=!0;else if(!b.isInstancedMesh&&V0.instancing===!0)i0=!0;else if(b.isSkinnedMesh&&V0.skinning===!1)i0=!0;else if(!b.isSkinnedMesh&&V0.skinning===!0)i0=!0;else if(b.isInstancedMesh&&V0.instancingColor===!0&&b.instanceColor===null)i0=!0;else if(b.isInstancedMesh&&V0.instancingColor===!1&&b.instanceColor!==null)i0=!0;else if(b.isInstancedMesh&&V0.instancingMorph===!0&&b.morphTexture===null)i0=!0;else if(b.isInstancedMesh&&V0.instancingMorph===!1&&b.morphTexture!==null)i0=!0;else if(V0.envMap!==_0)i0=!0;else if(f.fog===!0&&V0.fog!==U0)i0=!0;else if(V0.numClippingPlanes!==void 0&&(V0.numClippingPlanes!==l.numPlanes||V0.numIntersection!==l.numIntersection))i0=!0;else if(V0.vertexAlphas!==f0)i0=!0;else if(V0.vertexTangents!==u0)i0=!0;else if(V0.morphTargets!==M0)i0=!0;else if(V0.morphNormals!==c0)i0=!0;else if(V0.morphColors!==DJ)i0=!0;else if(V0.morphTargetsCount!==jJ)i0=!0;else if(V0.numLightProbeGrids!==eZ(C.state.lightProbeGridArray))i0=!0;else if(V0.outputColorSpace!==H0||V0.toneMapping!==WJ)q9=!0}else i0=!0,V0.__version=f.version;let vJ=V0.currentProgram;if(i0===!0||q9===!0){if(vJ=q9===!0?lH(f,j,b,H0,WJ):M7(f,j,b),A&&f.isNodeMaterial)A.onUpdateProgram(f,vJ,V0)}let O6=!1,n8=!1,F9=!1,s0=vJ.getUniforms(),AJ=V0.uniforms;if(E0.useProgram(vJ.program))O6=!0,n8=!0,F9=!0;if(f.id!==K0)K0=f.id,n8=!0;if(O6||u!==M){if(E0.buffers.depth.getReversed()&&M.reversedDepth!==!0)M._reversedDepth=!0,M.updateProjectionMatrix();s0.setValue(y,"projectionMatrix",M.projectionMatrix),s0.setValue(y,"viewMatrix",M.matrixWorldInverse);let IJ=s0.map.cameraPosition;if(IJ!==void 0)IJ.setValue(y,LJ.setFromMatrixPosition(M.matrixWorld));if(zJ.logarithmicDepthBuffer)s0.setValue(y,"logDepthBufFC",2/(Math.log(M.far+1)/Math.LN2));if(f.isMeshPhongMaterial||f.isMeshToonMaterial||f.isMeshLambertMaterial||f.isMeshBasicMaterial||f.isMeshStandardMaterial||f.isShaderMaterial)s0.setValue(y,"isOrthographic",M.isOrthographicCamera===!0);if(u!==M)u=M,n8=!0,F9=!0}if(V0.needsLights){if(xJ.state.sunShadowMap.length>0)s0.setValue(y,"sunShadowMap",xJ.state.sunShadowMap,h0);if(xJ.state.directionalShadowMap.length>0)s0.setValue(y,"directionalShadowMap",xJ.state.directionalShadowMap,h0);if(xJ.state.spotShadowMap.length>0)s0.setValue(y,"spotShadowMap",xJ.state.spotShadowMap,h0);if(xJ.state.pointShadowMap.length>0)s0.setValue(y,"pointShadowMap",xJ.state.pointShadowMap,h0)}if(b.isSkinnedMesh){s0.setOptional(y,b,"bindMatrix"),s0.setOptional(y,b,"bindMatrixInverse");let HJ=b.skeleton;if(HJ){if(HJ.boneTexture===null)HJ.computeBoneTexture();s0.setValue(y,"boneTexture",HJ.boneTexture,h0)}}if(b.isBatchedMesh){if(s0.setOptional(y,b,"batchingTexture"),s0.setValue(y,"batchingTexture",b._matricesTexture,h0),s0.setOptional(y,b,"batchingIdTexture"),s0.setValue(y,"batchingIdTexture",b._indirectTexture,h0),s0.setOptional(y,b,"batchingColorTexture"),b._colorsTexture!==null)s0.setValue(y,"batchingColorTexture",b._colorsTexture,h0)}let N8=m.morphAttributes;if(N8.position!==void 0||N8.normal!==void 0||N8.color!==void 0)S.update(b,m,vJ);if(n8||V0.receiveShadow!==b.receiveShadow)V0.receiveShadow=b.receiveShadow,s0.setValue(y,"receiveShadow",b.receiveShadow);if((f.isMeshStandardMaterial||f.isMeshLambertMaterial||f.isMeshPhongMaterial)&&f.envMap===null&&j.environment!==null)AJ.envMapIntensity.value=j.environmentIntensity;if(AJ.dfgLUT!==void 0)AJ.dfgLUT.value=vN();if(n8){if(s0.setValue(y,"toneMappingExposure",T.toneMappingExposure),V0.needsLights)uH(AJ,F9);if(U0&&f.fog===!0)r.refreshFogUniforms(AJ,U0);if(r.refreshMaterialUniforms(AJ,f,T0,A0,C.state.transmissionRenderTarget[M.id]),V0.needsLights&&V0.numLightProbeGrids>0){let HJ=_,IJ=0;for(let P8 of C.state.lightProbeGridArray){if(P8.texture===null)continue;HJ.textures[IJ]=P8.texture,HJ.min[IJ]=P8.boundingBox.min,HJ.max[IJ]=P8.boundingBox.max,HJ.resolution[IJ]=P8.resolution,IJ++}for(let P8 in HJ)HJ[P8].length=IJ;AJ.probesSH.value=HJ.textures,AJ.probesMin.value=HJ.min,AJ.probesMax.value=HJ.max,AJ.probesResolution.value=HJ.resolution}Y6.upload(y,JW(V0),AJ,h0)}if(f.isShaderMaterial&&f.uniformsNeedUpdate===!0)Y6.upload(y,JW(V0),AJ,h0),f.uniformsNeedUpdate=!1;if(f.isSpriteMaterial)s0.setValue(y,"center",b.center);if(s0.setValue(y,"modelViewMatrix",b.modelViewMatrix),s0.setValue(y,"normalMatrix",b.normalMatrix),s0.setValue(y,"modelMatrix",b.matrixWorld),f.uniformsGroups!==void 0){let HJ=f.uniformsGroups;for(let IJ=0,P8=HJ.length;IJ<P8;IJ++){let ZW=HJ[IJ];G0.update(ZW,vJ),G0.bind(ZW,vJ)}}return vJ}function uH(M,j){M.ambientLightColor.needsUpdate=j,M.lightProbe.needsUpdate=j,M.sunLights.needsUpdate=j,M.sunLightShadows.needsUpdate=j,M.directionalLights.needsUpdate=j,M.directionalLightShadows.needsUpdate=j,M.pointLights.needsUpdate=j,M.pointLightShadows.needsUpdate=j,M.spotLights.needsUpdate=j,M.spotLightShadows.needsUpdate=j,M.rectAreaLights.needsUpdate=j,M.hemisphereLights.needsUpdate=j}function cH(M){return M.isMeshLambertMaterial||M.isMeshToonMaterial||M.isMeshPhongMaterial||M.isMeshStandardMaterial||M.isShadowMaterial||M.isShaderMaterial&&M.lights===!0}this.getActiveCubeFace=function(){return c},this.getActiveMipmapLevel=function(){return a},this.getRenderTarget=function(){return x},this.setRenderTargetTextures=function(M,j,m){let f=S0.get(M);if(f.__autoAllocateDepthBuffer=M.resolveDepthBuffer===!1,f.__autoAllocateDepthBuffer===!1)f.__useRenderToTexture=!1;S0.get(M.texture).__webglTexture=j,S0.get(M.depthTexture).__webglTexture=f.__autoAllocateDepthBuffer?void 0:m,f.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(M,j){let m=S0.get(M);m.__webglFramebuffer=j,m.__useDefaultFramebuffer=j===void 0},this.setRenderTarget=function(M,j=0,m=0){x=M,c=j,a=m;let f=null,b=!1,U0=!1;if(M){let H0=S0.get(M);if(H0.__useDefaultFramebuffer!==void 0){E0.bindFramebuffer(y.FRAMEBUFFER,H0.__webglFramebuffer),t.copy(M.viewport),$0.copy(M.scissor),z0=M.scissorTest,E0.viewport(t),E0.scissor($0),E0.setScissorTest(z0),K0=-1;return}else if(H0.__webglFramebuffer===void 0)h0.setupRenderTarget(M);else if(H0.__hasExternalTextures)h0.rebindTextures(M,S0.get(M.texture).__webglTexture,S0.get(M.depthTexture).__webglTexture);else if(M.depthBuffer){let f0=M.depthTexture;if(H0.__boundDepthTexture!==f0){if(f0!==null&&S0.has(f0)&&(M.width!==f0.image.width||M.height!==f0.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");h0.setupDepthRenderbuffer(M)}}let O0=M.texture;if(O0.isData3DTexture||O0.isDataArrayTexture||O0.isCompressedArrayTexture)U0=!0;let _0=S0.get(M).__webglFramebuffer;if(M.isWebGLCubeRenderTarget){if(Array.isArray(_0[j]))f=_0[j][m];else f=_0[j];b=!0}else if(M.samples>0&&h0.useMultisampledRTT(M)===!1)f=S0.get(M).__webglMultisampledFramebuffer;else if(Array.isArray(_0))f=_0[m];else f=_0;t.copy(M.viewport),$0.copy(M.scissor),z0=M.scissorTest}else t.copy(l0).multiplyScalar(T0).floor(),$0.copy(b0).multiplyScalar(T0).floor(),z0=XJ;if(m!==0)f=g;if(E0.bindFramebuffer(y.FRAMEBUFFER,f))E0.drawBuffers(M,f);if(E0.viewport(t),E0.scissor($0),E0.setScissorTest(z0),b){let H0=S0.get(M.texture);y.framebufferTexture2D(y.FRAMEBUFFER,y.COLOR_ATTACHMENT0,y.TEXTURE_CUBE_MAP_POSITIVE_X+j,H0.__webglTexture,m)}else if(U0){let H0=j;for(let O0=0;O0<M.textures.length;O0++){let _0=S0.get(M.textures[O0]);y.framebufferTextureLayer(y.FRAMEBUFFER,y.COLOR_ATTACHMENT0+O0,_0.__webglTexture,m,H0)}}else if(M!==null&&m!==0){let H0=S0.get(M.texture);y.framebufferTexture2D(y.FRAMEBUFFER,y.COLOR_ATTACHMENT0,y.TEXTURE_2D,H0.__webglTexture,m)}K0=-1};function $W(M){let j=S0.get(M);if(j.__readFormat!==M.format||j.__readType!==M.type)j.__readFormat=M.format,j.__readType=M.type,j.__formatReadable=zJ.textureFormatReadable(M.format),j.__typeReadable=zJ.textureTypeReadable(M.type);return j}if(this.readRenderTargetPixels=function(M,j,m,f,b,U0,D0,H0=0){if(!(M&&M.isWebGLRenderTarget)){j0("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let O0=S0.get(M).__webglFramebuffer;if(M.isWebGLCubeRenderTarget&&D0!==void 0){if(O0=O0[D0],Array.isArray(O0))O0=O0[0]}if(O0){E0.bindFramebuffer(y.FRAMEBUFFER,O0);try{let _0=M.textures[H0],f0=_0.format,u0=_0.type;if(M.textures.length>1)y.readBuffer(y.COLOR_ATTACHMENT0+H0);let M0=$W(_0);if(M0.__formatReadable===!1){j0("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(M0.__typeReadable===!1){j0("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}if(j>=0&&j<=M.width-f&&(m>=0&&m<=M.height-b))y.readPixels(j,m,f,b,J0.convert(f0),J0.convert(u0),U0)}finally{let _0=x!==null?S0.get(x).__webglFramebuffer:null;E0.bindFramebuffer(y.FRAMEBUFFER,_0)}}},this.readRenderTargetPixelsAsync=async function(M,j,m,f,b,U0,D0,H0=0){if(!(M&&M.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let O0=S0.get(M).__webglFramebuffer;if(M.isWebGLCubeRenderTarget&&D0!==void 0){if(O0=O0[D0],Array.isArray(O0))O0=O0[0]}if(O0)if(j>=0&&j<=M.width-f&&(m>=0&&m<=M.height-b)){E0.bindFramebuffer(y.FRAMEBUFFER,O0);let _0=M.textures[H0],f0=_0.format,u0=_0.type;if(M.textures.length>1)y.readBuffer(y.COLOR_ATTACHMENT0+H0);let M0=$W(_0);if(M0.__formatReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(M0.__typeReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let c0=y.createBuffer();y.bindBuffer(y.PIXEL_PACK_BUFFER,c0),y.bufferData(y.PIXEL_PACK_BUFFER,U0.byteLength,y.STREAM_READ),y.readPixels(j,m,f,b,J0.convert(f0),J0.convert(u0),0),y.bindBuffer(y.PIXEL_PACK_BUFFER,null);let DJ=x!==null?S0.get(x).__webglFramebuffer:null;E0.bindFramebuffer(y.FRAMEBUFFER,DJ);let WJ=y.fenceSync(y.SYNC_GPU_COMMANDS_COMPLETE,0);return y.flush(),await mK(y,WJ,4),y.bindBuffer(y.PIXEL_PACK_BUFFER,c0),y.getBufferSubData(y.PIXEL_PACK_BUFFER,0,U0),y.bindBuffer(y.PIXEL_PACK_BUFFER,null),y.deleteBuffer(c0),y.deleteSync(WJ),U0}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(M,j=null,m=0){let f=Math.pow(2,-m),b=Math.floor(M.image.width*f),U0=Math.floor(M.image.height*f),D0=j!==null?j.x:0,H0=j!==null?j.y:0;h0.setTexture2D(M,0),y.copyTexSubImage2D(y.TEXTURE_2D,m,0,0,D0,H0,b,U0),E0.unbindTexture()},this.copyTextureToTexture=function(M,j,m=null,f=null,b=0,U0=0){let D0,H0,O0,_0,f0,u0,M0,c0,DJ,WJ=M.isCompressedTexture?M.mipmaps[U0]:M.image;if(m!==null)D0=m.max.x-m.min.x,H0=m.max.y-m.min.y,O0=m.isBox3?m.max.z-m.min.z:1,_0=m.min.x,f0=m.min.y,u0=m.isBox3?m.min.z:0;else{let s0=Math.pow(2,-b);if(D0=Math.floor(WJ.width*s0),H0=Math.floor(WJ.height*s0),M.isDataArrayTexture)O0=WJ.depth;else if(M.isData3DTexture)O0=Math.floor(WJ.depth*s0);else O0=1;_0=0,f0=0,u0=0}if(f!==null)M0=f.x,c0=f.y,DJ=f.z;else M0=0,c0=0,DJ=0;let $J=J0.convert(j.format),jJ=J0.convert(j.type),V0;if(j.isData3DTexture)h0.setTexture3D(j,0),V0=y.TEXTURE_3D;else if(j.isDataArrayTexture||j.isCompressedArrayTexture)h0.setTexture2DArray(j,0),V0=y.TEXTURE_2D_ARRAY;else h0.setTexture2D(j,0),V0=y.TEXTURE_2D;E0.activeTexture(y.TEXTURE0),E0.pixelStorei(y.UNPACK_FLIP_Y_WEBGL,j.flipY),E0.pixelStorei(y.UNPACK_PREMULTIPLY_ALPHA_WEBGL,j.premultiplyAlpha),E0.pixelStorei(y.UNPACK_ALIGNMENT,j.unpackAlignment);let xJ=E0.getParameter(y.UNPACK_ROW_LENGTH),i0=E0.getParameter(y.UNPACK_IMAGE_HEIGHT),q9=E0.getParameter(y.UNPACK_SKIP_PIXELS),vJ=E0.getParameter(y.UNPACK_SKIP_ROWS),O6=E0.getParameter(y.UNPACK_SKIP_IMAGES);E0.pixelStorei(y.UNPACK_ROW_LENGTH,WJ.width),E0.pixelStorei(y.UNPACK_IMAGE_HEIGHT,WJ.height),E0.pixelStorei(y.UNPACK_SKIP_PIXELS,_0),E0.pixelStorei(y.UNPACK_SKIP_ROWS,f0),E0.pixelStorei(y.UNPACK_SKIP_IMAGES,u0);let n8=M.isDataArrayTexture||M.isData3DTexture,F9=j.isDataArrayTexture||j.isData3DTexture;if(M.isDepthTexture){let s0=S0.get(M),AJ=S0.get(j),N8=S0.get(s0.__renderTarget),HJ=S0.get(AJ.__renderTarget);E0.bindFramebuffer(y.READ_FRAMEBUFFER,N8.__webglFramebuffer),E0.bindFramebuffer(y.DRAW_FRAMEBUFFER,HJ.__webglFramebuffer);for(let IJ=0;IJ<O0;IJ++){if(n8)y.framebufferTextureLayer(y.READ_FRAMEBUFFER,y.COLOR_ATTACHMENT0,S0.get(M).__webglTexture,b,u0+IJ),y.framebufferTextureLayer(y.DRAW_FRAMEBUFFER,y.COLOR_ATTACHMENT0,S0.get(j).__webglTexture,U0,DJ+IJ);y.blitFramebuffer(_0,f0,_0+D0,f0+H0,M0,c0,M0+D0,c0+H0,y.DEPTH_BUFFER_BIT,y.NEAREST)}E0.bindFramebuffer(y.READ_FRAMEBUFFER,null),E0.bindFramebuffer(y.DRAW_FRAMEBUFFER,null)}else if(b!==0||M.isRenderTargetTexture||S0.has(M)){let s0=S0.get(M),AJ=S0.get(j);E0.bindFramebuffer(y.READ_FRAMEBUFFER,i),E0.bindFramebuffer(y.DRAW_FRAMEBUFFER,P);for(let N8=0;N8<O0;N8++){if(n8)y.framebufferTextureLayer(y.READ_FRAMEBUFFER,y.COLOR_ATTACHMENT0,s0.__webglTexture,b,u0+N8);else y.framebufferTexture2D(y.READ_FRAMEBUFFER,y.COLOR_ATTACHMENT0,y.TEXTURE_2D,s0.__webglTexture,b);if(F9)y.framebufferTextureLayer(y.DRAW_FRAMEBUFFER,y.COLOR_ATTACHMENT0,AJ.__webglTexture,U0,DJ+N8);else y.framebufferTexture2D(y.DRAW_FRAMEBUFFER,y.COLOR_ATTACHMENT0,y.TEXTURE_2D,AJ.__webglTexture,U0);if(b!==0)y.blitFramebuffer(_0,f0,_0+D0,f0+H0,M0,c0,M0+D0,c0+H0,y.COLOR_BUFFER_BIT,y.NEAREST);else if(F9)y.copyTexSubImage3D(V0,U0,M0,c0,DJ+N8,_0,f0,D0,H0);else y.copyTexSubImage2D(V0,U0,M0,c0,_0,f0,D0,H0)}E0.bindFramebuffer(y.READ_FRAMEBUFFER,null),E0.bindFramebuffer(y.DRAW_FRAMEBUFFER,null)}else if(F9)if(M.isDataTexture||M.isData3DTexture)y.texSubImage3D(V0,U0,M0,c0,DJ,D0,H0,O0,$J,jJ,WJ.data);else if(j.isCompressedArrayTexture)y.compressedTexSubImage3D(V0,U0,M0,c0,DJ,D0,H0,O0,$J,WJ.data);else y.texSubImage3D(V0,U0,M0,c0,DJ,D0,H0,O0,$J,jJ,WJ);else if(M.isDataTexture)y.texSubImage2D(y.TEXTURE_2D,U0,M0,c0,D0,H0,$J,jJ,WJ.data);else if(M.isCompressedTexture)y.compressedTexSubImage2D(y.TEXTURE_2D,U0,M0,c0,WJ.width,WJ.height,$J,WJ.data);else y.texSubImage2D(y.TEXTURE_2D,U0,M0,c0,D0,H0,$J,jJ,WJ);if(E0.pixelStorei(y.UNPACK_ROW_LENGTH,xJ),E0.pixelStorei(y.UNPACK_IMAGE_HEIGHT,i0),E0.pixelStorei(y.UNPACK_SKIP_PIXELS,q9),E0.pixelStorei(y.UNPACK_SKIP_ROWS,vJ),E0.pixelStorei(y.UNPACK_SKIP_IMAGES,O6),U0===0&&j.generateMipmaps===!0&&j.mipmapsAutoUpdate===!0)y.generateMipmap(V0);E0.unbindTexture()},this.initRenderTarget=function(M){if(S0.get(M).__webglFramebuffer===void 0)h0.setupRenderTarget(M)},this.initTexture=function(M){if(M.isCubeTexture)h0.setTextureCube(M,0);else if(M.isData3DTexture)h0.setTexture3D(M,0);else if(M.isDataArrayTexture||M.isCompressedArrayTexture)h0.setTexture2DArray(M,0);else h0.setTexture2D(M,0);E0.unbindTexture()},this.resetState=function(){c=0,a=0,x=null,E0.reset(),Z0.reset()},typeof __THREE_DEVTOOLS__!=="undefined")__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return ZZ}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(J){this._outputColorSpace=J;let Q=this.getContext();Q.drawingBufferColorSpace=g0._getDrawingBufferColorSpace(J),Q.unpackColorSpace=g0._getUnpackColorSpace()}}function gX(J,Q=0.0001){Q=Math.max(Q,Number.EPSILON);let $={},Z=J.getIndex(),W=J.getAttribute("position"),K=Z?Z.count:W.count,X=0,H=Object.keys(J.attributes),Y=[],U=new Map,G=[],E=["getX","getY","getZ","getW"],N=Q*0.5,F=Math.log10(1/Q),L=Math.pow(10,F),V=N*L;for(let O=0;O<K;O++){let z=Z?Z.getX(O):O,_="";for(let k=0,C=H.length;k<C;k++){let w=H[k],R=J.getAttribute(w),B=R.itemSize;for(let T=0;T<B;T++)_+=`${Math.trunc(R[E[T]](z)*L+V)},`}if(_ in $)G.push($[_]);else Y.push(z),$[_]=X,G.push(X),X++}let q=J.clone();for(let O in J.attributes)q.setAttribute(O,xX(J.attributes[O],Y,U));for(let O in J.morphAttributes)q.morphAttributes[O]=J.morphAttributes[O].map((z)=>xX(z,Y,U));return q.setIndex(G),q}function AZ(J,Q){if(Q===a$)return console.warn("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Geometry already defined as triangles."),J;if(Q===H7||Q===c7){let $=J.getIndex();if($===null){let K=[],X=J.getAttribute("position");if(X!==void 0){for(let H=0;H<X.count;H++)K.push(H);J.setIndex(K),$=J.getIndex()}else return console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Undefined position attribute. Processing not possible."),J}let Z=$.count-2,W=[];if(Q===H7)for(let K=1;K<=Z;K++)W.push($.getX(0)),W.push($.getX(K)),W.push($.getX(K+1));else for(let K=0;K<Z;K++)if(K%2===0)W.push($.getX(K)),W.push($.getX(K+1)),W.push($.getX(K+2));else W.push($.getX(K+2)),W.push($.getX(K+1)),W.push($.getX(K));if(W.length/3!==Z)console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unable to generate correct amount of triangles.");return J.setIndex(W),J.clearGroups(),J}else return console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unknown draw mode:",Q),J}function xX(J,Q,$=new Map){let Z=J.isInterleavedBufferAttribute,W=Z?J.data:J,K=Z?W.stride:J.itemSize,X=Z?$.get(W):void 0;if(X===void 0){let Y=new W.array.constructor(Q.length*K);for(let U=0;U<Q.length;U++)for(let G=0;G<K;G++)Y[U*K+G]=W.array[Q[U]*K+G];if(X=Z?new W.constructor(Y,K,W.meshPerAttribute):new J.constructor(Y,J.itemSize,J.normalized,J.meshPerAttribute),X.setUsage(W.usage),Z)$.set(W,X)}let H=Z?new J.constructor(X,J.itemSize,J.offset,J.normalized):X;if(H.name=J.name,!Z)H.gpuType=J.gpuType;return H}function pX(J){let Q=new Map,$=new Map,Z=J.clone();return mX(J,Z,function(W,K){Q.set(K,W),$.set(W,K)}),Z.traverse(function(W){if(!W.isSkinnedMesh)return;let K=W,X=Q.get(W),H=X.skeleton.bones;K.skeleton=X.skeleton.clone(),K.bindMatrix.copy(X.bindMatrix),K.skeleton.bones=H.map(function(Y){return $.get(Y)}),K.bind(K.skeleton,K.bindMatrix)}),Z}function mX(J,Q,$){$(J,Q);for(let Z=0;Z<J.children.length;Z++)mX(J.children[Z],Q.children[Z],$)}class fZ extends u8{constructor(J){super(J);this.dracoLoader=null,this.ktx2Loader=null,this.meshoptDecoder=null,this.pluginCallbacks=[],this.register(function(Q){return new oX(Q)}),this.register(function(Q){return new aX(Q)}),this.register(function(Q){return new rX(Q)}),this.register(function(Q){return new XH(Q)}),this.register(function(Q){return new HH(Q)}),this.register(function(Q){return new YH(Q)}),this.register(function(Q){return new eX(Q)}),this.register(function(Q){return new JH(Q)}),this.register(function(Q){return new QH(Q)}),this.register(function(Q){return new $H(Q)}),this.register(function(Q){return new iX(Q)}),this.register(function(Q){return new ZH(Q)}),this.register(function(Q){return new tX(Q)}),this.register(function(Q){return new KH(Q)}),this.register(function(Q){return new WH(Q)}),this.register(function(Q){return new nX(Q)}),this.register(function(Q){return new vZ(Q,m0.EXT_MESHOPT_COMPRESSION)}),this.register(function(Q){return new vZ(Q,m0.KHR_MESHOPT_COMPRESSION)}),this.register(function(Q){return new UH(Q)})}load(J,Q,$,Z){let W=this,K;if(this.resourcePath!=="")K=this.resourcePath;else if(this.path!==""){let Y=G9.extractUrlBase(J);K=G9.resolveURL(Y,this.path)}else K=G9.extractUrlBase(J);this.manager.itemStart(J);let X=function(Y){if(Z)Z(Y);else console.error(Y);W.manager.itemError(J),W.manager.itemEnd(J)},H=new $6(this.manager);H.setPriority(this.priority),H.setCache(this.cache),H.setPath(this.path),H.setResponseType("arraybuffer"),H.setRequestHeader(this.requestHeader),H.setWithCredentials(this.withCredentials),H.load(J,function(Y){try{W.parse(Y,K,function(U){Q(U),W.manager.itemEnd(J)},X)}catch(U){X(U)}},$,X)}setDRACOLoader(J){return this.dracoLoader=J,this}setKTX2Loader(J){return this.ktx2Loader=J,this}setMeshoptDecoder(J){return this.meshoptDecoder=J,this}register(J){if(this.pluginCallbacks.indexOf(J)===-1)this.pluginCallbacks.push(J);return this}unregister(J){if(this.pluginCallbacks.indexOf(J)!==-1)this.pluginCallbacks.splice(this.pluginCallbacks.indexOf(J),1);return this}parse(J,Q,$,Z){let W,K={},X={},H=new TextDecoder;if(typeof J==="string")W=JSON.parse(J);else if(J instanceof ArrayBuffer)if(H.decode(new Uint8Array(J,0,4))===GH){try{K[m0.KHR_BINARY_GLTF]=new EH(J)}catch(G){if(Z)Z(G);return}W=JSON.parse(K[m0.KHR_BINARY_GLTF].content)}else W=JSON.parse(H.decode(J));else W=J;if(W.asset===void 0||W.asset.version[0]<2){if(Z)Z(new Error("THREE.GLTFLoader: Unsupported asset. glTF versions >=2.0 are supported."));return}let Y=new RH(W,{path:Q||this.resourcePath||"",crossOrigin:this.crossOrigin,priority:this.priority,cache:this.cache,withCredentials:this.withCredentials,requestHeader:this.requestHeader,manager:this.manager,ktx2Loader:this.ktx2Loader,meshoptDecoder:this.meshoptDecoder});Y.fileLoader.setRequestHeader(this.requestHeader);for(let U=0;U<this.pluginCallbacks.length;U++){let G=this.pluginCallbacks[U](Y);if(!G.name)console.error("THREE.GLTFLoader: Invalid plugin found: missing name");X[G.name]=G,K[G.name]=!0}if(W.extensionsUsed)for(let U=0;U<W.extensionsUsed.length;++U){let G=W.extensionsUsed[U],E=W.extensionsRequired||[];switch(G){case m0.KHR_MATERIALS_UNLIT:K[G]=new sX;break;case m0.KHR_DRACO_MESH_COMPRESSION:K[G]=new NH(W,this.dracoLoader);break;case m0.KHR_TEXTURE_TRANSFORM:K[G]=new qH;break;case m0.KHR_MESH_QUANTIZATION:K[G]=new FH;break;default:if(E.indexOf(G)>=0&&X[G]===void 0)console.warn('THREE.GLTFLoader: Unknown extension "'+G+'".')}}Y.setExtensions(K),Y.setPlugins(X),Y.parse($,Z)}parseAsync(J,Q){let $=this;return new Promise(function(Z,W){$.parse(J,Q,Z,W)})}}function hN(){let J={};return{get:function(Q){return J[Q]},add:function(Q,$){J[Q]=$},remove:function(Q){delete J[Q]},removeAll:function(){J={}}}}function UJ(J,Q,$){let Z=J.json.materials[Q];if(Z.extensions&&Z.extensions[$])return Z.extensions[$];return null}var m0={KHR_BINARY_GLTF:"KHR_binary_glTF",KHR_DRACO_MESH_COMPRESSION:"KHR_draco_mesh_compression",KHR_LIGHTS_PUNCTUAL:"KHR_lights_punctual",KHR_MATERIALS_CLEARCOAT:"KHR_materials_clearcoat",KHR_MATERIALS_DIFFUSE_ROUGHNESS:"KHR_materials_diffuse_roughness",KHR_MATERIALS_DISPERSION:"KHR_materials_dispersion",KHR_MATERIALS_IOR:"KHR_materials_ior",KHR_MATERIALS_SHEEN:"KHR_materials_sheen",KHR_MATERIALS_SPECULAR:"KHR_materials_specular",KHR_MATERIALS_TRANSMISSION:"KHR_materials_transmission",KHR_MATERIALS_IRIDESCENCE:"KHR_materials_iridescence",KHR_MATERIALS_ANISOTROPY:"KHR_materials_anisotropy",KHR_MATERIALS_UNLIT:"KHR_materials_unlit",KHR_MATERIALS_VOLUME:"KHR_materials_volume",KHR_TEXTURE_BASISU:"KHR_texture_basisu",KHR_TEXTURE_TRANSFORM:"KHR_texture_transform",KHR_MESH_QUANTIZATION:"KHR_mesh_quantization",KHR_MATERIALS_EMISSIVE_STRENGTH:"KHR_materials_emissive_strength",EXT_MATERIALS_BUMP:"EXT_materials_bump",EXT_TEXTURE_WEBP:"EXT_texture_webp",EXT_TEXTURE_AVIF:"EXT_texture_avif",EXT_MESHOPT_COMPRESSION:"EXT_meshopt_compression",KHR_MESHOPT_COMPRESSION:"KHR_meshopt_compression",EXT_MESH_GPU_INSTANCING:"EXT_mesh_gpu_instancing"};class nX{constructor(J){this.parser=J,this.name=m0.KHR_LIGHTS_PUNCTUAL,this.cache={refs:{},uses:{}}}_markDefs(){let J=this.parser,Q=this.parser.json.nodes||[];for(let $=0,Z=Q.length;$<Z;$++){let W=Q[$];if(W.extensions&&W.extensions[this.name]&&W.extensions[this.name].light!==void 0)J._addNodeRef(this.cache,W.extensions[this.name].light)}}_loadLight(J){let Q=this.parser,$="light:"+J,Z=Q.cache.get($);if(Z)return Z;let W=Q.json,H=((W.extensions&&W.extensions[this.name]||{}).lights||[])[J],Y,U=new R0(16777215);if(H.color!==void 0)U.setRGB(H.color[0],H.color[1],H.color[2],tJ);let G=H.range!==void 0?H.range:0;switch(H.type){case"directional":Y=new IQ(U),Y.target.position.set(0,0,-1),Y.add(Y.target);break;case"point":Y=new _Q(U),Y.distance=G;break;case"spot":Y=new zQ(U),Y.distance=G,H.spot=H.spot||{},H.spot.innerConeAngle=H.spot.innerConeAngle!==void 0?H.spot.innerConeAngle:0,H.spot.outerConeAngle=H.spot.outerConeAngle!==void 0?H.spot.outerConeAngle:Math.PI/4,Y.angle=H.spot.outerConeAngle,Y.penumbra=1-H.spot.innerConeAngle/H.spot.outerConeAngle,Y.target.position.set(0,0,-1),Y.add(Y.target);break;default:throw new Error("THREE.GLTFLoader: Unexpected light type: "+H.type)}if(Y.position.set(0,0,0),C8(Y,H),H.intensity!==void 0)Y.intensity=H.intensity;return Y.name=Q.createUniqueName(H.name||"light_"+J),Z=Promise.resolve(Y),Q.cache.add($,Z),Z}getDependency(J,Q){if(J!=="light")return;return this._loadLight(Q)}createNodeAttachment(J){let Q=this,$=this.parser,W=$.json.nodes[J],X=(W.extensions&&W.extensions[this.name]||{}).light;if(X===void 0)return null;return this._loadLight(X).then(function(H){return $._getNodeRef(Q.cache,X,H)})}}class sX{constructor(){this.name=m0.KHR_MATERIALS_UNLIT}getMaterialType(){return J8}extendParams(J,Q,$){let Z=[];J.color=new R0(1,1,1),J.opacity=1;let W=Q.pbrMetallicRoughness;if(W){if(Array.isArray(W.baseColorFactor)){let K=W.baseColorFactor;J.color.setRGB(K[0],K[1],K[2],tJ),J.opacity=K[3]}if(W.baseColorTexture!==void 0)Z.push($.assignTexture(J,"map",W.baseColorTexture,M8))}return Promise.all(Z)}}class iX{constructor(J){this.parser=J,this.name=m0.KHR_MATERIALS_EMISSIVE_STRENGTH}extendMaterialParams(J,Q){let $=UJ(this.parser,J,this.name);if($===null)return Promise.resolve();if($.emissiveStrength!==void 0)Q.emissiveIntensity=$.emissiveStrength;return Promise.resolve()}}class oX{constructor(J){this.parser=J,this.name=m0.KHR_MATERIALS_CLEARCOAT}getMaterialType(J){return UJ(this.parser,J,this.name)!==null?iJ:null}extendMaterialParams(J,Q){let $=UJ(this.parser,J,this.name);if($===null)return Promise.resolve();let Z=[];if($.clearcoatFactor!==void 0)Q.clearcoat=$.clearcoatFactor;if($.clearcoatTexture!==void 0)Z.push(this.parser.assignTexture(Q,"clearcoatMap",$.clearcoatTexture));if($.clearcoatRoughnessFactor!==void 0)Q.clearcoatRoughness=$.clearcoatRoughnessFactor;if($.clearcoatRoughnessTexture!==void 0)Z.push(this.parser.assignTexture(Q,"clearcoatRoughnessMap",$.clearcoatRoughnessTexture));if($.clearcoatNormalTexture!==void 0){if(Z.push(this.parser.assignTexture(Q,"clearcoatNormalMap",$.clearcoatNormalTexture)),$.clearcoatNormalTexture.scale!==void 0){let W=$.clearcoatNormalTexture.scale;Q.clearcoatNormalScale=new L0(W,W)}}return Promise.all(Z)}}class aX{constructor(J){this.parser=J,this.name=m0.KHR_MATERIALS_DIFFUSE_ROUGHNESS}getMaterialType(J){return UJ(this.parser,J,this.name)!==null?iJ:null}extendMaterialParams(J,Q){let $=UJ(this.parser,J,this.name);if($===null)return Promise.resolve();let Z=[];if(Q.diffuseRoughness=$.diffuseRoughnessFactor!==void 0?$.diffuseRoughnessFactor:0,$.diffuseRoughnessTexture!==void 0)Z.push(this.parser.assignTexture(Q,"diffuseRoughnessMap",$.diffuseRoughnessTexture));return Promise.all(Z)}}class rX{constructor(J){this.parser=J,this.name=m0.KHR_MATERIALS_DISPERSION}getMaterialType(J){return UJ(this.parser,J,this.name)!==null?iJ:null}extendMaterialParams(J,Q){let $=UJ(this.parser,J,this.name);if($===null)return Promise.resolve();return Q.dispersion=$.dispersion!==void 0?$.dispersion:0,Promise.resolve()}}class tX{constructor(J){this.parser=J,this.name=m0.KHR_MATERIALS_IRIDESCENCE}getMaterialType(J){return UJ(this.parser,J,this.name)!==null?iJ:null}extendMaterialParams(J,Q){let $=UJ(this.parser,J,this.name);if($===null)return Promise.resolve();let Z=[];if($.iridescenceFactor!==void 0)Q.iridescence=$.iridescenceFactor;if($.iridescenceTexture!==void 0)Z.push(this.parser.assignTexture(Q,"iridescenceMap",$.iridescenceTexture));if($.iridescenceIor!==void 0)Q.iridescenceIOR=$.iridescenceIor;if($.iridescenceThicknessMinimum!==void 0)Q.iridescenceThicknessMinimum=$.iridescenceThicknessMinimum;if($.iridescenceThicknessMaximum!==void 0)Q.iridescenceThicknessMaximum=$.iridescenceThicknessMaximum;if($.iridescenceThicknessTexture!==void 0)Z.push(this.parser.assignTexture(Q,"iridescenceThicknessMap",$.iridescenceThicknessTexture));return Promise.all(Z)}}class eX{constructor(J){this.parser=J,this.name=m0.KHR_MATERIALS_SHEEN}getMaterialType(J){return UJ(this.parser,J,this.name)!==null?iJ:null}extendMaterialParams(J,Q){let $=UJ(this.parser,J,this.name);if($===null)return Promise.resolve();let Z=[];if(Q.sheenColor=new R0(0,0,0),Q.sheenRoughness=0,Q.sheen=1,$.sheenColorFactor!==void 0){let W=$.sheenColorFactor;Q.sheenColor.setRGB(W[0],W[1],W[2],tJ)}if($.sheenRoughnessFactor!==void 0)Q.sheenRoughness=$.sheenRoughnessFactor;if($.sheenColorTexture!==void 0)Z.push(this.parser.assignTexture(Q,"sheenColorMap",$.sheenColorTexture,M8));if($.sheenRoughnessTexture!==void 0)Z.push(this.parser.assignTexture(Q,"sheenRoughnessMap",$.sheenRoughnessTexture));return Promise.all(Z)}}class JH{constructor(J){this.parser=J,this.name=m0.KHR_MATERIALS_TRANSMISSION}getMaterialType(J){return UJ(this.parser,J,this.name)!==null?iJ:null}extendMaterialParams(J,Q){let $=UJ(this.parser,J,this.name);if($===null)return Promise.resolve();let Z=[];if($.transmissionFactor!==void 0)Q.transmission=$.transmissionFactor;if($.transmissionTexture!==void 0)Z.push(this.parser.assignTexture(Q,"transmissionMap",$.transmissionTexture));return Promise.all(Z)}}class QH{constructor(J){this.parser=J,this.name=m0.KHR_MATERIALS_VOLUME}getMaterialType(J){return UJ(this.parser,J,this.name)!==null?iJ:null}extendMaterialParams(J,Q){let $=UJ(this.parser,J,this.name);if($===null)return Promise.resolve();let Z=[];if(Q.thickness=$.thicknessFactor!==void 0?$.thicknessFactor:0,$.thicknessTexture!==void 0)Z.push(this.parser.assignTexture(Q,"thicknessMap",$.thicknessTexture));Q.attenuationDistance=$.attenuationDistance||1/0;let W=$.attenuationColor||[1,1,1];return Q.attenuationColor=new R0().setRGB(W[0],W[1],W[2],tJ),Promise.all(Z)}}class $H{constructor(J){this.parser=J,this.name=m0.KHR_MATERIALS_IOR}getMaterialType(J){return UJ(this.parser,J,this.name)!==null?iJ:null}extendMaterialParams(J,Q){let $=UJ(this.parser,J,this.name);if($===null)return Promise.resolve();if(Q.ior=$.ior!==void 0?$.ior:1.5,Q.ior===0)Q.ior=1000;return Promise.resolve()}}class ZH{constructor(J){this.parser=J,this.name=m0.KHR_MATERIALS_SPECULAR}getMaterialType(J){return UJ(this.parser,J,this.name)!==null?iJ:null}extendMaterialParams(J,Q){let $=UJ(this.parser,J,this.name);if($===null)return Promise.resolve();let Z=[];if(Q.specularIntensity=$.specularFactor!==void 0?$.specularFactor:1,$.specularTexture!==void 0)Z.push(this.parser.assignTexture(Q,"specularIntensityMap",$.specularTexture));let W=$.specularColorFactor||[1,1,1];if(Q.specularColor=new R0().setRGB(W[0],W[1],W[2],tJ),$.specularColorTexture!==void 0)Z.push(this.parser.assignTexture(Q,"specularColorMap",$.specularColorTexture,M8));return Promise.all(Z)}}class WH{constructor(J){this.parser=J,this.name=m0.EXT_MATERIALS_BUMP}getMaterialType(J){return UJ(this.parser,J,this.name)!==null?iJ:null}extendMaterialParams(J,Q){let $=UJ(this.parser,J,this.name);if($===null)return Promise.resolve();let Z=[];if(Q.bumpScale=$.bumpFactor!==void 0?$.bumpFactor:1,$.bumpTexture!==void 0)Z.push(this.parser.assignTexture(Q,"bumpMap",$.bumpTexture));return Promise.all(Z)}}class KH{constructor(J){this.parser=J,this.name=m0.KHR_MATERIALS_ANISOTROPY}getMaterialType(J){return UJ(this.parser,J,this.name)!==null?iJ:null}extendMaterialParams(J,Q){let $=UJ(this.parser,J,this.name);if($===null)return Promise.resolve();let Z=[];if($.anisotropyStrength!==void 0)Q.anisotropy=$.anisotropyStrength;if($.anisotropyRotation!==void 0)Q.anisotropyRotation=$.anisotropyRotation;if($.anisotropyTexture!==void 0)Z.push(this.parser.assignTexture(Q,"anisotropyMap",$.anisotropyTexture));return Promise.all(Z)}}class XH{constructor(J){this.parser=J,this.name=m0.KHR_TEXTURE_BASISU}loadTexture(J){let Q=this.parser,$=Q.json,Z=$.textures[J];if(!Z.extensions||!Z.extensions[this.name])return null;let W=Z.extensions[this.name],K=Q.options.ktx2Loader;if(!K)if($.extensionsRequired&&$.extensionsRequired.indexOf(this.name)>=0)throw new Error("THREE.GLTFLoader: setKTX2Loader must be called before loading KTX2 textures");else return null;return Q.loadTextureImage(J,W.source,K)}}class HH{constructor(J){this.parser=J,this.name=m0.EXT_TEXTURE_WEBP}loadTexture(J){let Q=this.name,$=this.parser,Z=$.json,W=Z.textures[J];if(!W.extensions||!W.extensions[Q])return null;let K=W.extensions[Q],X=Z.images[K.source],H=$.textureLoader;if(X.uri){let Y=$.options.manager.getHandler(X.uri);if(Y!==null)H=Y}return $.loadTextureImage(J,K.source,H)}}class YH{constructor(J){this.parser=J,this.name=m0.EXT_TEXTURE_AVIF}loadTexture(J){let Q=this.name,$=this.parser,Z=$.json,W=Z.textures[J];if(!W.extensions||!W.extensions[Q])return null;let K=W.extensions[Q],X=Z.images[K.source],H=$.textureLoader;if(X.uri){let Y=$.options.manager.getHandler(X.uri);if(Y!==null)H=Y}return $.loadTextureImage(J,K.source,H)}}class vZ{constructor(J,Q){this.name=Q,this.parser=J}loadBufferView(J){let Q=this.parser.json,$=Q.bufferViews[J];if($.extensions&&$.extensions[this.name]){let Z=$.extensions[this.name],W=this.parser.getDependency("buffer",Z.buffer),K=this.parser.options.meshoptDecoder;if(!K||!K.supported)if(Q.extensionsRequired&&Q.extensionsRequired.indexOf(this.name)>=0)throw new Error("THREE.GLTFLoader: setMeshoptDecoder must be called before loading compressed files");else return null;return W.then(function(X){let H=Z.byteOffset||0,Y=Z.byteLength||0,U=Z.count,G=Z.byteStride,E=new Uint8Array(X,H,Y);if(K.decodeGltfBufferAsync)return K.decodeGltfBufferAsync(U,G,E,Z.mode,Z.filter).then(function(N){return N.buffer});else return K.ready.then(function(){let N=new ArrayBuffer(U*G);return K.decodeGltfBuffer(new Uint8Array(N),U,G,E,Z.mode,Z.filter),N})})}else return null}}class UH{constructor(J){this.name=m0.EXT_MESH_GPU_INSTANCING,this.parser=J}createNodeMesh(J){let Q=this.parser.json,$=Q.nodes[J];if(!$.extensions||!$.extensions[this.name]||$.mesh===void 0)return null;let Z=Q.meshes[$.mesh];for(let Y of Z.primitives)if(Y.mode!==Y8.TRIANGLES&&Y.mode!==Y8.TRIANGLE_STRIP&&Y.mode!==Y8.TRIANGLE_FAN&&Y.mode!==void 0)return null;let K=$.extensions[this.name].attributes,X=[],H={};for(let Y in K)X.push(this.parser.getDependency("accessor",K[Y]).then((U)=>{return H[Y]=U,H[Y]}));if(X.length<1)return null;return X.push(this.parser.createNodeMesh(J)),Promise.all(X).then((Y)=>{let U=Y.pop(),G=U.isGroup?U.children:[U],E=Y[0].count,N=[];for(let F of G){let L=new v0,V=new v,q=new K8,O=new v(1,1,1),z=new EQ(F.geometry,F.material,E);for(let k=0;k<E;k++){if(H.TRANSLATION)V.fromBufferAttribute(H.TRANSLATION,k);if(H.ROTATION)q.fromBufferAttribute(H.ROTATION,k);if(H.SCALE)O.fromBufferAttribute(H.SCALE,k);z.setMatrixAt(k,L.compose(V,q,O))}let _=null;for(let k in H)if(k==="_COLOR_0"){let C=H[k];z.instanceColor=new J9(C.array,C.itemSize,C.normalized)}else if(k!=="TRANSLATION"&&k!=="ROTATION"&&k!=="SCALE"){if(_===null){let w=z.geometry;_=new EJ,_.name=w.name;for(let R in w.attributes)_.setAttribute(R,w.attributes[R]);for(let R in w.morphAttributes)_.morphAttributes[R]=w.morphAttributes[R];if(w.index!==null)_.setIndex(w.index);_.morphTargetsRelative=w.morphTargetsRelative;for(let R of w.groups)_.addGroup(R.start,R.count,R.materialIndex);if(w.boundingBox!==null)_.boundingBox=w.boundingBox.clone();if(w.boundingSphere!==null)_.boundingSphere=w.boundingSphere.clone();_.drawRange.start=w.drawRange.start,_.drawRange.count=w.drawRange.count,_.userData=Object.assign({},w.userData),z.geometry=_}let C=H[k];_.setAttribute(k,new J9(C.array,C.itemSize,C.normalized))}KJ.prototype.copy.call(z,F),this.parser.assignFinalMaterial(z),N.push(z)}if(U.isGroup)return U.clear(),U.add(...N),U;return N[0]})}}var GH="glTF",G6=12,lX={JSON:1313821514,BIN:5130562};class EH{constructor(J){this.name=m0.KHR_BINARY_GLTF,this.content=null,this.body=null;let Q=new DataView(J,0,G6),$=new TextDecoder;if(this.header={magic:$.decode(new Uint8Array(J.slice(0,4))),version:Q.getUint32(4,!0),length:Q.getUint32(8,!0)},this.header.magic!==GH)throw new Error("THREE.GLTFLoader: Unsupported glTF-Binary header.");else if(this.header.version<2)throw new Error("THREE.GLTFLoader: Legacy binary file detected.");let Z=this.header.length-G6,W=new DataView(J,G6),K=0;while(K<Z){let X=W.getUint32(K,!0);K+=4;let H=W.getUint32(K,!0);if(K+=4,H===lX.JSON){let Y=new Uint8Array(J,G6+K,X);this.content=$.decode(Y)}else if(H===lX.BIN){let Y=G6+K;this.body=J.slice(Y,Y+X)}K+=X}if(this.content===null)throw new Error("THREE.GLTFLoader: JSON content not found.")}}class NH{constructor(J,Q){if(!Q)throw new Error("THREE.GLTFLoader: No DRACOLoader instance provided.");this.name=m0.KHR_DRACO_MESH_COMPRESSION,this.json=J,this.dracoLoader=Q,this.dracoLoader.preload()}decodePrimitive(J,Q){let $=this.json,Z=this.dracoLoader,W=J.extensions[this.name].bufferView,K=J.extensions[this.name].attributes,X={},H={},Y={};for(let U in K){let G=yZ[U]||U.toLowerCase();X[G]=K[U]}for(let U in J.attributes){let G=yZ[U]||U.toLowerCase();if(K[U]!==void 0){let E=$.accessors[J.attributes[U]],N=R7[E.componentType];Y[G]=N.name,H[G]=E.normalized===!0}}return Q.getDependency("bufferView",W).then(function(U){return new Promise(function(G,E){Z.decodeDracoFile(U,function(N){for(let F in N.attributes){let L=N.attributes[F],V=H[F];if(V!==void 0)L.normalized=V}G(N)},X,Y,tJ,E)})})}}class qH{constructor(){this.name=m0.KHR_TEXTURE_TRANSFORM}extendTexture(J,Q){if((Q.texCoord===void 0||Q.texCoord===J.channel)&&Q.offset===void 0&&Q.rotation===void 0&&Q.scale===void 0)return J;if(J=J.clone(),Q.texCoord!==void 0)J.channel=Q.texCoord;if(Q.offset!==void 0)J.offset.fromArray(Q.offset);if(Q.rotation!==void 0)J.rotation=Q.rotation;if(Q.scale!==void 0)J.repeat.fromArray(Q.scale);if(Q.rotation!==void 0){let $=Math.cos(J.rotation),Z=Math.sin(J.rotation);J.matrix.set(J.repeat.x*$,J.repeat.y*Z,J.offset.x,-J.repeat.x*Z,J.repeat.y*$,J.offset.y,0,0,1),J.matrixAutoUpdate=!1}return J.needsUpdate=!0,J}}class FH{constructor(){this.name=m0.KHR_MESH_QUANTIZATION}}class bZ extends d8{constructor(J,Q,$,Z){super(J,Q,$,Z)}copySampleValue_(J){let Q=this.resultBuffer,$=this.sampleValues,Z=this.valueSize,W=J*Z*3+Z;for(let K=0;K!==Z;K++)Q[K]=$[W+K];return Q}interpolate_(J,Q,$,Z){let W=this.resultBuffer,K=this.sampleValues,X=this.valueSize,H=X*2,Y=X*3,U=Z-Q,G=($-Q)/U,E=G*G,N=E*G,F=J*Y,L=F-Y,V=-2*N+3*E,q=N-E,O=1-V,z=q-E+G;for(let _=0;_!==X;_++){let k=K[L+_+X],C=K[L+_+H]*U,w=K[F+_+X],R=K[F+_]*U;W[_]=O*k+z*C+V*w+q*R}return W}}var fN=new K8;class OH extends bZ{interpolate_(J,Q,$,Z){let W=super.interpolate_(J,Q,$,Z);return fN.fromArray(W).normalize().toArray(W),W}}var Y8={FLOAT:5126,FLOAT_MAT3:35675,FLOAT_MAT4:35676,FLOAT_VEC2:35664,FLOAT_VEC3:35665,FLOAT_VEC4:35666,LINEAR:9729,REPEAT:10497,SAMPLER_2D:35678,POINTS:0,LINES:1,LINE_LOOP:2,LINE_STRIP:3,TRIANGLES:4,TRIANGLE_STRIP:5,TRIANGLE_FAN:6,UNSIGNED_BYTE:5121,UNSIGNED_SHORT:5123},R7={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},dX={9728:R8,9729:fJ,9984:o6,9985:K7,9986:z9,9987:L8},uX={33071:W7,33648:i6,10497:Z7},TZ={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16},yZ={POSITION:"position",NORMAL:"normal",TANGENT:"tangent",TEXCOORD_0:"uv",TEXCOORD_1:"uv1",TEXCOORD_2:"uv2",TEXCOORD_3:"uv3",COLOR_0:"color",WEIGHTS_0:"skinWeight",JOINTS_0:"skinIndex"},E9={scale:"scale",translation:"position",rotation:"quaternion",weights:"morphTargetInfluences"},bN={CUBICSPLINE:void 0,LINEAR:$Q,STEP:o$},SZ={OPAQUE:"OPAQUE",MASK:"MASK",BLEND:"BLEND"};function xN(J){if(J.DefaultMaterial===void 0)J.DefaultMaterial=new q7({color:16777215,emissive:0,metalness:1,roughness:1,transparent:!1,depthTest:!0,side:Q9});return J.DefaultMaterial}function T9(J,Q,$){for(let Z in $.extensions)if(J[Z]===void 0)Q.userData.gltfExtensions=Q.userData.gltfExtensions||{},Q.userData.gltfExtensions[Z]=$.extensions[Z]}function C8(J,Q){if(Q.extras!==void 0)if(typeof Q.extras==="object")Object.assign(J.userData,Q.extras);else console.warn("THREE.GLTFLoader: Ignoring primitive type .extras, "+Q.extras)}function gN(J,Q,$){let Z=!1,W=!1,K=!1;for(let U=0,G=Q.length;U<G;U++){let E=Q[U];if(E.POSITION!==void 0)Z=!0;if(E.NORMAL!==void 0)W=!0;if(E.COLOR_0!==void 0)K=!0;if(Z&&W&&K)break}if(!Z&&!W&&!K)return Promise.resolve(J);let X=[],H=[],Y=[];for(let U=0,G=Q.length;U<G;U++){let E=Q[U];if(Z){let N=E.POSITION!==void 0?$.getDependency("accessor",E.POSITION):J.attributes.position;X.push(N)}if(W){let N=E.NORMAL!==void 0?$.getDependency("accessor",E.NORMAL):J.attributes.normal;H.push(N)}if(K){let N=E.COLOR_0!==void 0?$.getDependency("accessor",E.COLOR_0):J.attributes.color;Y.push(N)}}return Promise.all([Promise.all(X),Promise.all(H),Promise.all(Y)]).then(function(U){let G=U[0],E=U[1],N=U[2];if(Z)J.morphAttributes.position=G;if(W)J.morphAttributes.normal=E;if(K)J.morphAttributes.color=N;return J.morphTargetsRelative=!0,J})}function pN(J,Q){if(J.updateMorphTargets(),Q.weights!==void 0)for(let $=0,Z=Q.weights.length;$<Z;$++)J.morphTargetInfluences[$]=Q.weights[$];if(Q.extras&&Array.isArray(Q.extras.targetNames)){let $=Q.extras.targetNames;if(J.morphTargetInfluences.length===$.length){J.morphTargetDictionary={};for(let Z=0,W=$.length;Z<W;Z++)J.morphTargetDictionary[$[Z]]=Z}else console.warn("THREE.GLTFLoader: Invalid extras.targetNames length. Ignoring names.")}}function mN(J){let Q,$=J.extensions&&J.extensions[m0.KHR_DRACO_MESH_COMPRESSION];if($)Q="draco:"+$.bufferView+":"+$.indices+":"+jZ($.attributes);else Q=J.indices+":"+jZ(J.attributes)+":"+J.mode;if(J.targets!==void 0)for(let Z=0,W=J.targets.length;Z<W;Z++)Q+=":"+jZ(J.targets[Z]);return Q}function jZ(J){let Q="",$=Object.keys(J).sort();for(let Z=0,W=$.length;Z<W;Z++)Q+=$[Z]+":"+J[$[Z]]+";";return Q}function hZ(J){switch(J){case Int8Array:return 0.007874015748031496;case Uint8Array:return 0.00392156862745098;case Int16Array:return 0.00003051850947599719;case Uint16Array:return 0.000015259021896696422;default:throw new Error("THREE.GLTFLoader: Unsupported normalized accessor component type.")}}function lN(J){if(J.search(/\.jpe?g($|\?)/i)>0||J.search(/^data\:image\/jpeg/)===0)return"image/jpeg";if(J.search(/\.webp($|\?)/i)>0||J.search(/^data\:image\/webp/)===0)return"image/webp";if(J.search(/\.ktx2($|\?)/i)>0||J.search(/^data\:image\/ktx2/)===0)return"image/ktx2";return"image/png"}var dN=new v0;class RH{constructor(J={},Q={}){this.json=J,this.extensions={},this.plugins={},this.options=Q,this.cache=new hN,this.associations=new Map,this.primitiveCache={},this.nodeCache={},this.meshCache={refs:{},uses:{}},this.cameraCache={refs:{},uses:{}},this.lightCache={refs:{},uses:{}},this.sourceCache={},this.textureCache={},this.nodeNamesUsed={};let $=!1,Z=-1,W=!1,K=-1;if(typeof navigator!=="undefined"&&typeof navigator.userAgent!=="undefined"){let X=navigator.userAgent;$=/^((?!chrome|android).)*safari/i.test(X)===!0;let H=X.match(/Version\/(\d+)/);Z=$&&H?parseInt(H[1],10):-1,W=X.indexOf("Firefox")>-1,K=W?X.match(/Firefox\/([0-9]+)\./)[1]:-1}if(typeof createImageBitmap==="undefined"||$&&Z<17||W&&K<98)this.textureLoader=new kQ(this.options.manager),this.textureLoader.setPriority(this.options.priority),this.textureLoader.setCache(this.options.cache);else this.textureLoader=new CQ(this.options.manager),this.textureLoader.setPriority(this.options.priority),this.textureLoader.setCache(this.options.cache);if(this.textureLoader.setCrossOrigin(this.options.crossOrigin),this.textureLoader.setWithCredentials(this.options.withCredentials),this.textureLoader.setRequestHeader(this.options.requestHeader),this.fileLoader=new $6(this.options.manager),this.fileLoader.setPriority(this.options.priority),this.fileLoader.setCache(this.options.cache),this.fileLoader.setResponseType("arraybuffer"),this.options.withCredentials||this.options.crossOrigin==="use-credentials")this.fileLoader.setWithCredentials(!0)}setExtensions(J){this.extensions=J}setPlugins(J){this.plugins=J}parse(J,Q){let $=this,Z=this.json,W=this.extensions;this.cache.removeAll(),this.nodeCache={},this._invokeAll(function(K){return K._markDefs&&K._markDefs()}),Promise.all(this._invokeAll(function(K){return K.beforeRoot&&K.beforeRoot()})).then(function(){return Promise.all([$.getDependencies("scene"),$.getDependencies("animation"),$.getDependencies("camera")])}).then(function(K){let X={scene:K[0][Z.scene||0],scenes:K[0],animations:K[1],cameras:K[2],asset:Z.asset,parser:$,userData:{}};return T9(W,X,Z),C8(X,Z),Promise.all($._invokeAll(function(H){return H.afterRoot&&H.afterRoot(X)})).then(function(){for(let H of X.scenes)H.updateMatrixWorld();J(X)})}).catch(Q)}_markDefs(){let J=this.json.nodes||[],Q=this.json.skins||[],$=this.json.meshes||[];for(let Z=0,W=Q.length;Z<W;Z++){let K=Q[Z].joints;for(let X=0,H=K.length;X<H;X++)J[K[X]].isBone=!0}for(let Z=0,W=J.length;Z<W;Z++){let K=J[Z];if(K.mesh!==void 0){if(this._addNodeRef(this.meshCache,K.mesh),K.skin!==void 0)$[K.mesh].isSkinnedMesh=!0}if(K.camera!==void 0)this._addNodeRef(this.cameraCache,K.camera)}}_addNodeRef(J,Q){if(Q===void 0)return;if(J.refs[Q]===void 0)J.refs[Q]=J.uses[Q]=0;J.refs[Q]++}_getNodeRef(J,Q,$){if(J.refs[Q]<=1)return $;let Z=$.clone(),W=(K,X)=>{let H=this.associations.get(K);if(H!=null)this.associations.set(X,H);for(let[Y,U]of K.children.entries())W(U,X.children[Y])};return W($,Z),Z.name+="_instance_"+J.uses[Q]++,Z}_invokeOne(J){let Q=Object.values(this.plugins);Q.push(this);for(let $=0;$<Q.length;$++){let Z=J(Q[$]);if(Z)return Z}return null}_invokeAll(J){let Q=Object.values(this.plugins);Q.unshift(this);let $=[];for(let Z=0;Z<Q.length;Z++){let W=J(Q[Z]);if(W)$.push(W)}return $}getDependency(J,Q){let $=J+":"+Q,Z=this.cache.get($);if(!Z){switch(J){case"scene":Z=this.loadScene(Q);break;case"node":Z=this._invokeOne(function(W){return W.loadNode&&W.loadNode(Q)});break;case"mesh":Z=this._invokeOne(function(W){return W.loadMesh&&W.loadMesh(Q)});break;case"accessor":Z=this.loadAccessor(Q);break;case"bufferView":Z=this._invokeOne(function(W){return W.loadBufferView&&W.loadBufferView(Q)});break;case"buffer":Z=this.loadBuffer(Q);break;case"material":Z=this._invokeOne(function(W){return W.loadMaterial&&W.loadMaterial(Q)});break;case"texture":Z=this._invokeOne(function(W){return W.loadTexture&&W.loadTexture(Q)});break;case"skin":Z=this.loadSkin(Q);break;case"animation":Z=this._invokeOne(function(W){return W.loadAnimation&&W.loadAnimation(Q)});break;case"camera":Z=this.loadCamera(Q);break;default:if(Z=this._invokeOne(function(W){return W!=this&&W.getDependency&&W.getDependency(J,Q)}),!Z)throw new Error("Unknown type: "+J);break}this.cache.add($,Z)}return Z}getDependencies(J){let Q=this.cache.get(J);if(!Q){let $=this,Z=this.json[J+(J==="mesh"?"es":"s")]||[];Q=Promise.all(Z.map(function(W,K){return $.getDependency(J,K)})),this.cache.add(J,Q)}return Q}loadBuffer(J){let Q=this.json.buffers[J],$=this.fileLoader;if(Q.type&&Q.type!=="arraybuffer")throw new Error("THREE.GLTFLoader: "+Q.type+" buffer type is not supported.");if(Q.uri===void 0&&J===0)return Promise.resolve(this.extensions[m0.KHR_BINARY_GLTF].body);let Z=this.options;return new Promise(function(W,K){$.load(G9.resolveURL(Q.uri,Z.path),W,void 0,function(){K(new Error('THREE.GLTFLoader: Failed to load buffer "'+Q.uri+'".'))})})}loadBufferView(J){let Q=this.json.bufferViews[J];return this.getDependency("buffer",Q.buffer).then(function($){let Z=Q.byteLength||0,W=Q.byteOffset||0;return $.slice(W,W+Z)})}loadAccessor(J){let Q=this,$=this.json,Z=this.json.accessors[J];if(Z.bufferView===void 0&&Z.sparse===void 0){let K=TZ[Z.type],X=R7[Z.componentType],H=Z.normalized===!0,Y=new X(Z.count*K);return Promise.resolve(new OJ(Y,K,H))}let W=[];if(Z.bufferView!==void 0)W.push(this.getDependency("bufferView",Z.bufferView));else W.push(null);if(Z.sparse!==void 0)W.push(this.getDependency("bufferView",Z.sparse.indices.bufferView)),W.push(this.getDependency("bufferView",Z.sparse.values.bufferView));return Promise.all(W).then(function(K){let X=K[0],H=TZ[Z.type],Y=R7[Z.componentType],U=Y.BYTES_PER_ELEMENT,G=U*H,E=Z.byteOffset||0,N=Z.bufferView!==void 0?$.bufferViews[Z.bufferView].byteStride:void 0,F=Z.normalized===!0,L,V;if(N&&N!==G){let q=Math.floor(E/N),O="InterleavedBuffer:"+Z.bufferView+":"+Z.componentType+":"+q+":"+Z.count,z=Q.cache.get(O);if(!z)L=new Y(X,q*N,Z.count*N/U),z=new Y7(L,N/U),Q.cache.add(O,z);V=new e8(z,H,E%N/U,F)}else{if(X===null)L=new Y(Z.count*H);else L=new Y(X,E,Z.count*H);V=new OJ(L,H,F)}if(Z.sparse!==void 0){let q=TZ.SCALAR,O=R7[Z.sparse.indices.componentType],z=Z.sparse.indices.byteOffset||0,_=Z.sparse.values.byteOffset||0,k=new O(K[1],z,Z.sparse.count*q),C=new Y(K[2],_,Z.sparse.count*H);if(X!==null)V=new OJ(V.array.slice(),V.itemSize,V.normalized);V.normalized=!1;for(let w=0,R=k.length;w<R;w++){let B=k[w];if(V.setX(B,C[w*H]),H>=2)V.setY(B,C[w*H+1]);if(H>=3)V.setZ(B,C[w*H+2]);if(H>=4)V.setW(B,C[w*H+3]);if(H>=5)throw new Error("THREE.GLTFLoader: Unsupported itemSize in sparse BufferAttribute.")}V.normalized=F}return V})}loadTexture(J){let Q=this.json,$=this.options,W=Q.textures[J].source,K=Q.images[W],X=this.textureLoader;if(K.uri){let H=$.manager.getHandler(K.uri);if(H!==null)X=H}return this.loadTextureImage(J,W,X)}loadTextureImage(J,Q,$){let Z=this,W=this.json,K=W.textures[J],X=W.images[Q],H=(X.uri||X.bufferView)+":"+K.sampler;if(this.textureCache[H])return this.textureCache[H];let Y=this.loadImageSource(Q,$).then(function(U){if(U.flipY=!1,U.name=K.name||X.name||"",U.name===""&&typeof X.uri==="string"&&X.uri.startsWith("data:image/")===!1)U.name=X.uri;let E=(W.samplers||{})[K.sampler]||{};return U.magFilter=dX[E.magFilter]||fJ,U.minFilter=dX[E.minFilter]||L8,U.wrapS=uX[E.wrapS]||Z7,U.wrapT=uX[E.wrapT]||Z7,U.generateMipmaps=!U.isCompressedTexture&&U.minFilter!==R8&&U.minFilter!==fJ,Z.associations.set(U,{textures:J}),U}).catch(function(){return null});return this.textureCache[H]=Y,Y}loadImageSource(J,Q){let $=this,Z=this.json,W=this.options;if(this.sourceCache[J]!==void 0)return this.sourceCache[J].then((E)=>E.clone());let K=Z.images[J],X=self.URL||self.webkitURL,H=K.uri||"",Y=!1,U;if(Q.isKTX2Loader===!0&&K.bufferView!==void 0)U=$.getDependency("bufferView",K.bufferView).then(function(E){return new Promise(function(N,F){Q.parse(E,N,F)})});else{if(K.bufferView!==void 0)H=$.getDependency("bufferView",K.bufferView).then(function(E){Y=!0;let N=new Blob([E],{type:K.mimeType});return H=X.createObjectURL(N),H});else if(K.uri===void 0)throw new Error("THREE.GLTFLoader: Image "+J+" is missing URI and bufferView");U=Promise.resolve(H).then(function(E){return new Promise(function(N,F){let L=N;if(Q.isImageBitmapLoader===!0)L=function(V){let q=new FJ(V);q.needsUpdate=!0,N(q)};Q.load(G9.resolveURL(E,W.path),L,void 0,F)})})}let G=U.then(function(E){if(Y===!0)X.revokeObjectURL(H);return C8(E,K),E.userData.mimeType=K.mimeType||lN(K.uri),E}).catch(function(E){throw console.error("THREE.GLTFLoader: Couldn't load texture",H),E});return this.sourceCache[J]=G,G}assignTexture(J,Q,$,Z){let W=this;return this.getDependency("texture",$.index).then(function(K){if(!K)return null;if($.texCoord!==void 0&&$.texCoord>0)K=K.clone(),K.channel=$.texCoord;if(W.extensions[m0.KHR_TEXTURE_TRANSFORM]){let X=$.extensions!==void 0?$.extensions[m0.KHR_TEXTURE_TRANSFORM]:void 0;if(X){let H=W.associations.get(K);K=W.extensions[m0.KHR_TEXTURE_TRANSFORM].extendTexture(K,X),W.associations.set(K,H)}}if(Z!==void 0)K.colorSpace=Z;return J[Q]=K,K})}assignFinalMaterial(J){let{geometry:Q,material:$}=J,Z=Q.attributes.tangent===void 0,W=Q.attributes.color!==void 0,K=Q.attributes.normal===void 0;if(J.isPoints){let X="PointsMaterial:"+$.uuid,H=this.cache.get(X);if(!H)H=new e7,sJ.prototype.copy.call(H,$),H.color.copy($.color),H.map=$.map,H.sizeAttenuation=!1,this.cache.add(X,H);$=H}else if(J.isLine){let X="LineBasicMaterial:"+$.uuid,H=this.cache.get(X);if(!H)H=new t7,sJ.prototype.copy.call(H,$),H.color.copy($.color),H.map=$.map,this.cache.add(X,H);$=H}if(Z||W||K){let X="ClonedMaterial:"+$.uuid+":";if(Z)X+="derivative-tangents:";if(W)X+="vertex-colors:";if(K)X+="flat-shading:";let H=this.cache.get(X);if(!H){if(H=$.clone(),W)H.vertexColors=!0;if(K)H.flatShading=!0;if(Z){if(H.normalScale)H.normalScale.y*=-1;if(H.clearcoatNormalScale)H.clearcoatNormalScale.y*=-1}this.cache.add(X,H),this.associations.set(H,this.associations.get($))}$=H}J.material=$}getMaterialType(){return q7}loadMaterial(J){let Q=this,$=this.json,Z=this.extensions,W=$.materials[J],K,X={},H=W.extensions||{},Y=[];if(H[m0.KHR_MATERIALS_UNLIT]){let G=Z[m0.KHR_MATERIALS_UNLIT];K=G.getMaterialType(),Y.push(G.extendParams(X,W,Q))}else{let G=W.pbrMetallicRoughness||{};if(X.color=new R0(1,1,1),X.opacity=1,Array.isArray(G.baseColorFactor)){let E=G.baseColorFactor;X.color.setRGB(E[0],E[1],E[2],tJ),X.opacity=E[3]}if(G.baseColorTexture!==void 0)Y.push(Q.assignTexture(X,"map",G.baseColorTexture,M8));if(X.metalness=G.metallicFactor!==void 0?G.metallicFactor:1,X.roughness=G.roughnessFactor!==void 0?G.roughnessFactor:1,G.metallicRoughnessTexture!==void 0)Y.push(Q.assignTexture(X,"metalnessMap",G.metallicRoughnessTexture)),Y.push(Q.assignTexture(X,"roughnessMap",G.metallicRoughnessTexture));K=this._invokeOne(function(E){return E.getMaterialType&&E.getMaterialType(J)}),Y.push(Promise.all(this._invokeAll(function(E){return E.extendMaterialParams&&E.extendMaterialParams(J,X)})))}if(W.doubleSided===!0)X.side=nJ;let U=W.alphaMode||SZ.OPAQUE;if(U===SZ.BLEND)X.transparent=!0,X.depthWrite=!1;else if(X.transparent=!1,U===SZ.MASK)X.alphaTest=W.alphaCutoff!==void 0?W.alphaCutoff:0.5;if(W.normalTexture!==void 0&&K!==J8){if(Y.push(Q.assignTexture(X,"normalMap",W.normalTexture)),X.normalScale=new L0(1,1),W.normalTexture.scale!==void 0){let G=W.normalTexture.scale;X.normalScale.set(G,G)}}if(W.occlusionTexture!==void 0&&K!==J8){if(Y.push(Q.assignTexture(X,"aoMap",W.occlusionTexture)),W.occlusionTexture.strength!==void 0)X.aoMapIntensity=W.occlusionTexture.strength}if(W.emissiveFactor!==void 0&&K!==J8){let G=W.emissiveFactor;X.emissive=new R0().setRGB(G[0],G[1],G[2],tJ)}if(W.emissiveTexture!==void 0&&K!==J8)Y.push(Q.assignTexture(X,"emissiveMap",W.emissiveTexture,M8));return Promise.all(Y).then(function(){let G=new K(X);if(W.name)G.name=W.name;if(C8(G,W),Q.associations.set(G,{materials:J}),W.extensions)T9(Z,G,W);return G})}createUniqueName(J){let Q=o0.sanitizeNodeName(J||"");if(Q in this.nodeNamesUsed)return Q+"_"+ ++this.nodeNamesUsed[Q];else return this.nodeNamesUsed[Q]=0,Q}loadGeometries(J){let Q=this,$=this.extensions,Z=this.primitiveCache;function W(X){return $[m0.KHR_DRACO_MESH_COMPRESSION].decodePrimitive(X,Q).then(function(H){return cX(H,X,Q)})}let K=[];for(let X=0,H=J.length;X<H;X++){let Y=J[X],U=mN(Y),G=Z[U];if(G)K.push(G.promise);else{let E;if(Y.extensions&&Y.extensions[m0.KHR_DRACO_MESH_COMPRESSION])E=W(Y);else E=cX(new EJ,Y,Q);if(Y.mode===Y8.TRIANGLE_STRIP)E=E.then((N)=>AZ(N,c7));else if(Y.mode===Y8.TRIANGLE_FAN)E=E.then((N)=>AZ(N,H7));Z[U]={primitive:Y,promise:E},K.push(E)}}return Promise.all(K)}loadMesh(J){let Q=this,$=this.json,Z=this.extensions,W=$.meshes[J],K=W.primitives,X=[];for(let H=0,Y=K.length;H<Y;H++){let U=K[H].material===void 0?xN(this.cache):this.getDependency("material",K[H].material);X.push(U)}return X.push(Q.loadGeometries(K)),Promise.all(X).then(async function(H){let Y=H.slice(0,H.length-1),U=H[H.length-1],G=[];for(let N=0,F=U.length;N<F;N++){let L=U[N],V=K[N],q,O=Y[N];if(V.mode===Y8.TRIANGLES||V.mode===Y8.TRIANGLE_STRIP||V.mode===Y8.TRIANGLE_FAN||V.mode===void 0){let z=W.isSkinnedMesh===!0,_=L.hasAttribute("skinIndex")&&L.hasAttribute("skinWeight");if(z&&_===!1)console.warn("THREE.GLTFLoader: Missing skinIndex or skinWeight attributes. Skinning disabled.");if(q=z&&_?new GQ(L,O):new r0(L,O),q.isSkinnedMesh===!0)q.normalizeSkinWeights()}else if(V.mode===Y8.LINES)q=new qQ(L,O);else if(V.mode===Y8.LINE_STRIP)q=new G7(L,O);else if(V.mode===Y8.LINE_LOOP)q=new FQ(L,O);else if(V.mode===Y8.POINTS)q=new w9(L,O);else throw new Error("THREE.GLTFLoader: Primitive mode unsupported: "+V.mode);if(Object.keys(q.geometry.morphAttributes).length>0)pN(q,W);if(q.name=Q.createUniqueName(W.name||"mesh_"+J),C8(q,W),V.extensions)T9(Z,q,V);Q.assignFinalMaterial(q),G.push(q)}for(let N=0,F=G.length;N<F;N++)Q.associations.set(G[N],{meshes:J,primitives:N});if(G.length===1){if(W.extensions)T9(Z,G[0],W);return G[0]}let E=new mJ;if(W.extensions)T9(Z,E,W);Q.associations.set(E,{meshes:J});for(let N=0,F=G.length;N<F;N++)E.add(G[N]);return E})}loadCamera(J){let Q,$=this.json.cameras[J],Z=$[$.type];if(!Z){console.warn("THREE.GLTFLoader: Missing camera parameters.");return}if($.type==="perspective")Q=new wJ(l8.radToDeg(Z.yfov),Z.aspectRatio||1,Z.znear||1,Z.zfar||2000000);else if($.type==="orthographic")Q=new U9(-Z.xmag,Z.xmag,Z.ymag,-Z.ymag,Z.znear,Z.zfar);if($.name)Q.name=this.createUniqueName($.name);return C8(Q,$),Promise.resolve(Q)}loadSkin(J){let Q=this.json.skins[J],$=[];for(let Z=0,W=Q.joints.length;Z<W;Z++)$.push(this._loadNodeShallow(Q.joints[Z]));if(Q.inverseBindMatrices!==void 0)$.push(this.getDependency("accessor",Q.inverseBindMatrices));else $.push(null);return Promise.all($).then(function(Z){let W=Z.pop(),K=Z,X=[],H=[];for(let Y=0,U=K.length;Y<U;Y++){let G=K[Y];if(G){X.push(G);let E=new v0;if(W!==null)E.fromArray(W.array,Y*16);H.push(E)}else console.warn('THREE.GLTFLoader: Joint "%s" could not be found.',Q.joints[Y])}return new r7(X,H)})}loadAnimation(J){let Q=this.json,$=this,Z=Q.animations[J],W=Z.name?Z.name:"animation_"+J,K=[],X=[],H=[],Y=[],U=[];for(let G=0,E=Z.channels.length;G<E;G++){let N=Z.channels[G],F=Z.samplers[N.sampler],L=N.target,V=L.node,q=Z.parameters!==void 0?Z.parameters[F.input]:F.input,O=Z.parameters!==void 0?Z.parameters[F.output]:F.output;if(L.node===void 0)continue;K.push(this.getDependency("node",V)),X.push(this.getDependency("accessor",q)),H.push(this.getDependency("accessor",O)),Y.push(F),U.push(L)}return Promise.all([Promise.all(K),Promise.all(X),Promise.all(H),Promise.all(Y),Promise.all(U)]).then(function(G){let E=G[0],N=G[1],F=G[2],L=G[3],V=G[4],q=[];for(let z=0,_=E.length;z<_;z++){let k=E[z],C=N[z],w=F[z],R=L[z],B=V[z];if(k===void 0)continue;if(k.updateMatrix)k.updateMatrix();let T=$._createAnimationTracks(k,C,w,R,B);if(T)for(let p=0;p<T.length;p++)q.push(T[p])}let O=new VQ(W,void 0,q);return C8(O,Z),O})}createNodeMesh(J){let Q=this.json,$=this,Z=Q.nodes[J];if(Z.mesh===void 0)return null;return $.getDependency("mesh",Z.mesh).then(function(W){let K=$._getNodeRef($.meshCache,Z.mesh,W);if(Z.weights!==void 0)K.traverse(function(X){if(!X.isMesh)return;for(let H=0,Y=Z.weights.length;H<Y;H++)X.morphTargetInfluences[H]=Z.weights[H]});return K})}loadNode(J){let Q=this.json,$=this,Z=Q.nodes[J],W=$._loadNodeShallow(J),K=[],X=Z.children||[];for(let Y=0,U=X.length;Y<U;Y++)K.push($.getDependency("node",X[Y]));let H=Z.skin===void 0?Promise.resolve(null):$.getDependency("skin",Z.skin);return Promise.all([W,Promise.all(K),H]).then(function(Y){let U=Y[0],G=Y[1],E=Y[2];if(E!==null)U.traverse(function(N){if(!N.isSkinnedMesh)return;N.bind(E,dN)});for(let N=0,F=G.length;N<F;N++)U.add(G[N]);if(U.userData.pivot!==void 0&&G.length>0){let N=U.userData.pivot,F=G[0];U.pivot=new v().fromArray(N),U.position.x-=N[0],U.position.y-=N[1],U.position.z-=N[2],F.position.set(0,0,0),delete U.userData.pivot}return U})}_loadNodeShallow(J){let Q=this.json,$=this.extensions,Z=this;if(this.nodeCache[J]!==void 0)return this.nodeCache[J];let W=Q.nodes[J],K=W.name?Z.createUniqueName(W.name):"",X=[],H=Z._invokeOne(function(Y){return Y.createNodeMesh&&Y.createNodeMesh(J)});if(H)X.push(H);if(W.camera!==void 0)X.push(Z.getDependency("camera",W.camera).then(function(Y){return Z._getNodeRef(Z.cameraCache,W.camera,Y)}));return Z._invokeAll(function(Y){return Y.createNodeAttachment&&Y.createNodeAttachment(J)}).forEach(function(Y){X.push(Y)}),this.nodeCache[J]=Promise.all(X).then(function(Y){let U;if(W.isBone===!0)U=new o7;else if(Y.length>1)U=new mJ;else if(Y.length===1)U=Y[0];else U=new KJ;if(U!==Y[0])for(let G=0,E=Y.length;G<E;G++)U.add(Y[G]);if(W.name)U.userData.name=W.name,U.name=K;if(C8(U,W),W.extensions)T9($,U,W);if(W.matrix!==void 0){let G=new v0;G.fromArray(W.matrix),U.applyMatrix4(G)}else{if(W.translation!==void 0)U.position.fromArray(W.translation);if(W.rotation!==void 0)U.quaternion.fromArray(W.rotation);if(W.scale!==void 0)U.scale.fromArray(W.scale)}if(!Z.associations.has(U))Z.associations.set(U,{});else if(W.mesh!==void 0&&Z.meshCache.refs[W.mesh]>1){let G=Z.associations.get(U);Z.associations.set(U,{...G})}return Z.associations.get(U).nodes=J,U}),this.nodeCache[J]}loadScene(J){let Q=this.extensions,$=this.json.scenes[J],Z=this,W=new mJ;if($.name)W.name=Z.createUniqueName($.name);if(C8(W,$),$.extensions)T9(Q,W,$);let K=$.nodes||[],X=[];for(let H=0,Y=K.length;H<Y;H++)X.push(Z.getDependency("node",K[H]));return Promise.all(X).then(function(H){for(let U=0,G=H.length;U<G;U++){let E=H[U];if(E.parent!==null)W.add(pX(E));else W.add(E)}let Y=(U)=>{let G=new Map;for(let[E,N]of Z.associations)if(E instanceof sJ||E instanceof FJ)G.set(E,N);return U.traverse((E)=>{let N=Z.associations.get(E);if(N!=null)G.set(E,N)}),G};return Z.associations=Y(W),W})}_createAnimationTracks(J,Q,$,Z,W){let K=[],X=J.name?J.name:J.uuid,H=[];function Y(N){if(N.morphTargetInfluences)H.push(N.name?N.name:N.uuid)}if(E9[W.path]===E9.weights){if(Y(J),J.isGroup)J.children.forEach(Y)}else H.push(X);let U;switch(E9[W.path]){case E9.weights:U=X9;break;case E9.rotation:U=H9;break;case E9.translation:case E9.scale:U=A9;break;default:switch($.itemSize){case 1:U=X9;break;case 2:case 3:default:U=A9;break}break}let G=Z.interpolation!==void 0?bN[Z.interpolation]:$Q,E=this._getArrayFromAccessor($);for(let N=0,F=H.length;N<F;N++){let L=new U(H[N]+"."+E9[W.path],Q.array,E,G);if(Z.interpolation==="CUBICSPLINE")this._createCubicSplineTrackInterpolant(L);K.push(L)}return K}_getArrayFromAccessor(J){let Q=J.array;if(J.normalized){let $=hZ(Q.constructor),Z=new Float32Array(Q.length);for(let W=0,K=Q.length;W<K;W++)Z[W]=Q[W]*$;Q=Z}return Q}_createCubicSplineTrackInterpolant(J){J.createInterpolant=function Q($){return new(this instanceof H9?OH:bZ)(this.times,this.values,this.getValueSize()/3,$)},J.createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline=!0}}function uN(J,Q,$){let Z=Q.attributes,W=new X8;if(Z.POSITION!==void 0){let H=$.json.accessors[Z.POSITION],Y=H.min,U=H.max;if(Y!==void 0&&U!==void 0){if(W.set(new v(Y[0],Y[1],Y[2]),new v(U[0],U[1],U[2])),H.normalized){let G=hZ(R7[H.componentType]);W.min.multiplyScalar(G),W.max.multiplyScalar(G)}}else{console.warn("THREE.GLTFLoader: Missing min/max properties for accessor POSITION.");return}}else return;let K=Q.targets;if(K!==void 0){let H=new v,Y=new v;for(let U=0,G=K.length;U<G;U++){let E=K[U];if(E.POSITION!==void 0){let N=$.json.accessors[E.POSITION],F=N.min,L=N.max;if(F!==void 0&&L!==void 0){if(Y.setX(Math.max(Math.abs(F[0]),Math.abs(L[0]))),Y.setY(Math.max(Math.abs(F[1]),Math.abs(L[1]))),Y.setZ(Math.max(Math.abs(F[2]),Math.abs(L[2]))),N.normalized){let V=hZ(R7[N.componentType]);Y.multiplyScalar(V)}H.max(Y)}else console.warn("THREE.GLTFLoader: Missing min/max properties for accessor POSITION.")}}W.expandByVector(H)}J.boundingBox=W;let X=new eJ;W.getCenter(X.center),X.radius=W.min.distanceTo(W.max)/2,J.boundingSphere=X}function cX(J,Q,$){let Z=Q.attributes,W=[];function K(X,H){return $.getDependency("accessor",X).then(function(Y){J.setAttribute(H,Y)})}for(let X in Z){let H=yZ[X]||X.toLowerCase();if(H in J.attributes)continue;W.push(K(Z[X],H))}if(Q.indices!==void 0&&!J.index){let X=$.getDependency("accessor",Q.indices).then(function(H){J.setIndex(H)});W.push(X)}if(g0.workingColorSpace!==tJ&&"COLOR_0"in Z)console.warn(`THREE.GLTFLoader: Converting vertex colors from "srgb-linear" to "${g0.workingColorSpace}" not supported.`);return C8(J,Q),uN(J,Q,$),Promise.all(W).then(function(){return Q.targets!==void 0?gN(J,Q.targets,$):J})}var L7={name:"CopyShader",uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform float opacity;

		uniform sampler2D tDiffuse;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = opacity * texel;


		}`};class U8{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error("THREE.Pass: .render() must be implemented in derived pass.")}dispose(){}}var cN=new U9(-1,1,1,-1,0,1);class LH extends EJ{constructor(){super();this.setAttribute("position",new YJ([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute("uv",new YJ([0,2,0,0,2,0],2))}}var nN=new LH;class S9{constructor(J){this._mesh=new r0(nN,J)}dispose(){this._mesh.geometry.dispose()}render(J){J.render(this._mesh,cN)}get material(){return this._mesh.material}set material(J){this._mesh.material=J}}class xZ extends U8{constructor(J,Q="tDiffuse"){super();if(this.textureID=Q,this.uniforms=null,this.material=null,J instanceof NJ)this.uniforms=J.uniforms,this.material=J;else if(J)this.uniforms=V8.clone(J.uniforms),this.material=new NJ({name:J.name!==void 0?J.name:"unspecified",defines:Object.assign({},J.defines),uniforms:this.uniforms,vertexShader:J.vertexShader,fragmentShader:J.fragmentShader});this._fsQuad=new S9(this.material)}render(J,Q,$){if(this.uniforms[this.textureID])this.uniforms[this.textureID].value=$.texture;if(this._fsQuad.material=this.material,this.renderToScreen)J.setRenderTarget(null),this._fsQuad.render(J);else{if(J.setRenderTarget(Q),this.clear)J.clear(J.autoClearColor,J.autoClearDepth,J.autoClearStencil);this._fsQuad.render(J)}}dispose(){this.material.dispose(),this._fsQuad.dispose()}}class vQ extends U8{constructor(J,Q){super();this.scene=J,this.camera=Q,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(J,Q,$){let Z=J.getContext(),W=J.state;W.buffers.color.setMask(!1),W.buffers.depth.setMask(!1),W.buffers.color.setLocked(!0),W.buffers.depth.setLocked(!0);let K,X;if(this.inverse)K=0,X=1;else K=1,X=0;if(W.buffers.stencil.setTest(!0),W.buffers.stencil.setOp(Z.REPLACE,Z.REPLACE,Z.REPLACE),W.buffers.stencil.setFunc(Z.ALWAYS,K,4294967295),W.buffers.stencil.setClear(X),W.buffers.stencil.setLocked(!0),J.setRenderTarget($),this.clear)J.clear();if(J.render(this.scene,this.camera),J.setRenderTarget(Q),this.clear)J.clear();J.render(this.scene,this.camera),W.buffers.color.setLocked(!1),W.buffers.depth.setLocked(!1),W.buffers.color.setMask(!0),W.buffers.depth.setMask(!0),W.buffers.stencil.setLocked(!1),W.buffers.stencil.setFunc(Z.EQUAL,1,4294967295),W.buffers.stencil.setOp(Z.KEEP,Z.KEEP,Z.KEEP),W.buffers.stencil.setLocked(!0)}}class gZ extends U8{constructor(){super();this.needsSwap=!1}render(J){J.state.buffers.stencil.setLocked(!1),J.state.buffers.stencil.setTest(!1)}}class pZ{constructor(J,Q){if(this.renderer=J,this._pixelRatio=J.getPixelRatio(),Q===void 0){let $=J.getSize(new L0);this._width=$.width,this._height=$.height,Q=new VJ(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:PJ}),Q.texture.name="EffectComposer.rt1"}else this._width=Q.width,this._height=Q.height;this.renderTarget1=Q,this.renderTarget2=Q.clone(),this.renderTarget2.texture.name="EffectComposer.rt2",this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new xZ(L7),this.copyPass.material.blending=b8,this.timer=new F7}swapBuffers(){let J=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=J}addPass(J){this.passes.push(J),J.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(J,Q){this.passes.splice(Q,0,J),J.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(J){let Q=this.passes.indexOf(J);if(Q!==-1)this.passes.splice(Q,1)}isLastEnabledPass(J){for(let Q=J+1;Q<this.passes.length;Q++)if(this.passes[Q].enabled)return!1;return!0}render(J){if(this.timer.update(),J===void 0)J=this.timer.getDelta();let Q=this.renderer.getRenderTarget(),$=!1;for(let Z=0,W=this.passes.length;Z<W;Z++){let K=this.passes[Z];if(K.enabled===!1)continue;if(K.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(Z),K.render(this.renderer,this.writeBuffer,this.readBuffer,J,$),K.needsSwap){if($){let X=this.renderer.getContext(),H=this.renderer.state.buffers.stencil;H.setFunc(X.NOTEQUAL,1,4294967295),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,J),H.setFunc(X.EQUAL,1,4294967295)}this.swapBuffers()}if(vQ!==void 0){if(K instanceof vQ)$=!0;else if(K instanceof gZ)$=!1}}this.renderer.setRenderTarget(Q)}reset(J){if(J===void 0){let Q=this.renderer.getSize(new L0);this._pixelRatio=this.renderer.getPixelRatio(),this._width=Q.width,this._height=Q.height,J=this.renderTarget1.clone(),J.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=J,this.renderTarget2=J.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(J,Q){this._width=J,this._height=Q;let $=this._width*this._pixelRatio,Z=this._height*this._pixelRatio;this.renderTarget1.setSize($,Z),this.renderTarget2.setSize($,Z);for(let W=0;W<this.passes.length;W++)this.passes[W].setSize($,Z)}setPixelRatio(J){this._pixelRatio=J,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}}class mZ extends U8{constructor(J,Q,$=null,Z=null,W=null){super();this.scene=J,this.camera=Q,this.overrideMaterial=$,this.clearColor=Z,this.clearAlpha=W,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this.isRenderPass=!0,this._oldClearColor=new R0}render(J,Q,$){let Z=J.autoClear;J.autoClear=!1;let W,K;if(this.overrideMaterial!==null)K=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial;if(this.clearColor!==null)J.getClearColor(this._oldClearColor),J.setClearColor(this.clearColor,J.getClearAlpha());if(this.clearAlpha!==null)W=J.getClearAlpha(),J.setClearAlpha(this.clearAlpha);if(this.clearDepth==!0)J.clearDepth();if(J.setRenderTarget(this.renderToScreen?null:$),this.clear===!0)J.clear(J.autoClearColor,J.autoClearDepth,J.autoClearStencil);if(J.render(this.scene,this.camera),this.clearColor!==null)J.setClearColor(this._oldClearColor);if(this.clearAlpha!==null)J.setClearAlpha(W);if(this.overrideMaterial!==null)this.scene.overrideMaterial=K;J.autoClear=Z}}var DH={name:"LuminosityHighPassShader",uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new R0(0)},defaultOpacity:{value:0}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform sampler2D tDiffuse;
		uniform vec3 defaultColor;
		uniform float defaultOpacity;
		uniform float luminosityThreshold;
		uniform float smoothWidth;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );

			float v = luminance( texel.xyz );

			vec4 outputColor = vec4( defaultColor.rgb, defaultOpacity );

			float alpha = smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, v );

			gl_FragColor = mix( outputColor, texel, alpha );

		}`};class j9 extends U8{constructor(J,Q=1,$,Z){super();this.strength=Q,this.radius=$,this.threshold=Z,this.resolution=J!==void 0?new L0(J.x,J.y):new L0(256,256),this.clearColor=new R0(0,0,0),this.needsSwap=!1,this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let W=Math.round(this.resolution.x/2),K=Math.round(this.resolution.y/2);this.renderTargetBright=new VJ(W,K,{type:PJ,depthBuffer:!1}),this.renderTargetBright.texture.name="UnrealBloomPass.bright",this.renderTargetBright.texture.generateMipmaps=!1;for(let U=0;U<this.nMips;U++){let G=new VJ(W,K,{type:PJ,depthBuffer:!1});G.texture.name="UnrealBloomPass.h"+U,G.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(G);let E=new VJ(W,K,{type:PJ,depthBuffer:!1});E.texture.name="UnrealBloomPass.v"+U,E.texture.generateMipmaps=!1,this.renderTargetsVertical.push(E),W=Math.round(W/2),K=Math.round(K/2)}let X=DH;this.highPassUniforms=V8.clone(X.uniforms),this.highPassUniforms.luminosityThreshold.value=Z,this.highPassUniforms.smoothWidth.value=0.01,this.materialHighPassFilter=new NJ({uniforms:this.highPassUniforms,vertexShader:X.vertexShader,fragmentShader:X.fragmentShader}),this.separableBlurMaterials=[];let H=[6,10,14,18,22];W=Math.round(this.resolution.x/2),K=Math.round(this.resolution.y/2);for(let U=0;U<this.nMips;U++)this.separableBlurMaterials.push(this._getSeparableBlurMaterial(H[U])),this.separableBlurMaterials[U].uniforms.invSize.value=new L0(1/W,1/K),W=Math.round(W/2),K=Math.round(K/2);this.compositeMaterial=this._getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=Q,this.compositeMaterial.uniforms.bloomRadius.value=0.1;let Y=[1,0.8,0.6,0.4,0.2];this.compositeMaterial.uniforms.bloomFactors.value=Y,this.bloomTintColors=[new v(1,1,1),new v(1,1,1),new v(1,1,1),new v(1,1,1),new v(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,this.copyUniforms=V8.clone(L7.uniforms),this.blendMaterial=new NJ({uniforms:this.copyUniforms,vertexShader:L7.vertexShader,fragmentShader:L7.fragmentShader,premultipliedAlpha:!0,blending:x8,depthTest:!1,depthWrite:!1,transparent:!0}),this._oldClearColor=new R0,this._oldClearAlpha=1,this._basic=new J8,this._fsQuad=new S9(null)}dispose(){for(let J=0;J<this.renderTargetsHorizontal.length;J++)this.renderTargetsHorizontal[J].dispose();for(let J=0;J<this.renderTargetsVertical.length;J++)this.renderTargetsVertical[J].dispose();this.renderTargetBright.dispose();for(let J=0;J<this.separableBlurMaterials.length;J++)this.separableBlurMaterials[J].dispose();this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this._basic.dispose(),this._fsQuad.dispose()}setSize(J,Q){let $=Math.round(J/2),Z=Math.round(Q/2);this.renderTargetBright.setSize($,Z);for(let W=0;W<this.nMips;W++)this.renderTargetsHorizontal[W].setSize($,Z),this.renderTargetsVertical[W].setSize($,Z),this.separableBlurMaterials[W].uniforms.invSize.value=new L0(1/$,1/Z),$=Math.round($/2),Z=Math.round(Z/2)}render(J,Q,$,Z,W){J.getClearColor(this._oldClearColor),this._oldClearAlpha=J.getClearAlpha();let K=J.autoClear;if(J.autoClear=!1,J.setClearColor(this.clearColor,0),W)J.state.buffers.stencil.setTest(!1);if(this.renderToScreen)this._fsQuad.material=this._basic,this._basic.map=$.texture,J.setRenderTarget(null),J.clear(),this._fsQuad.render(J);this.highPassUniforms.tDiffuse.value=$.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this._fsQuad.material=this.materialHighPassFilter,J.setRenderTarget(this.renderTargetBright),J.clear(),this._fsQuad.render(J);let X=this.renderTargetBright;for(let H=0;H<this.nMips;H++)this._fsQuad.material=this.separableBlurMaterials[H],this.separableBlurMaterials[H].uniforms.colorTexture.value=X.texture,this.separableBlurMaterials[H].uniforms.direction.value=j9.BlurDirectionX,J.setRenderTarget(this.renderTargetsHorizontal[H]),J.clear(),this._fsQuad.render(J),this.separableBlurMaterials[H].uniforms.colorTexture.value=this.renderTargetsHorizontal[H].texture,this.separableBlurMaterials[H].uniforms.direction.value=j9.BlurDirectionY,J.setRenderTarget(this.renderTargetsVertical[H]),J.clear(),this._fsQuad.render(J),X=this.renderTargetsVertical[H];if(this._fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,J.setRenderTarget(this.renderTargetsHorizontal[0]),J.clear(),this._fsQuad.render(J),this._fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,W)J.state.buffers.stencil.setTest(!0);if(this.renderToScreen)J.setRenderTarget(null),this._fsQuad.render(J);else J.setRenderTarget($),this._fsQuad.render(J);J.setClearColor(this._oldClearColor,this._oldClearAlpha),J.autoClear=K}_getSeparableBlurMaterial(J){let Q=[],$=J/3;for(let K=0;K<J;K++)Q.push(0.39894*Math.exp(-0.5*K*K/($*$))/$);let Z=[],W=[];for(let K=1;K<J;K+=2){let X=Q[K],H=K+1<J?Q[K+1]:0,Y=X+H;Z.push((K*X+(K+1)*H)/Y),W.push(Y)}return new NJ({defines:{KERNEL_PAIRS:Z.length},uniforms:{colorTexture:{value:null},invSize:{value:new L0(0.5,0.5)},direction:{value:new L0(0.5,0.5)},centerWeight:{value:Q[0]},gaussianOffsets:{value:Z},gaussianWeights:{value:W}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				#include <common>

				varying vec2 vUv;

				uniform sampler2D colorTexture;
				uniform vec2 invSize;
				uniform vec2 direction;
				uniform float centerWeight;
				uniform float gaussianOffsets[KERNEL_PAIRS];
				uniform float gaussianWeights[KERNEL_PAIRS];

				void main() {

					vec3 diffuseSum = texture2D( colorTexture, vUv ).rgb * centerWeight;

					for ( int i = 0; i < KERNEL_PAIRS; i ++ ) {

						vec2 uvOffset = direction * invSize * gaussianOffsets[ i ];
						vec3 sample1 = texture2D( colorTexture, vUv + uvOffset ).rgb;
						vec3 sample2 = texture2D( colorTexture, vUv - uvOffset ).rgb;
						diffuseSum += ( sample1 + sample2 ) * gaussianWeights[ i ];

					}

					gl_FragColor = vec4( diffuseSum, 1.0 );

				}`})}_getCompositeMaterial(J){return new NJ({defines:{NUM_MIPS:J},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				varying vec2 vUv;

				uniform sampler2D blurTexture1;
				uniform sampler2D blurTexture2;
				uniform sampler2D blurTexture3;
				uniform sampler2D blurTexture4;
				uniform sampler2D blurTexture5;
				uniform float bloomStrength;
				uniform float bloomRadius;
				uniform float bloomFactors[NUM_MIPS];
				uniform vec3 bloomTintColors[NUM_MIPS];

				float lerpBloomFactor( const in float factor ) {

					float mirrorFactor = 1.2 - factor;
					return mix( factor, mirrorFactor, bloomRadius );

				}

				void main() {

					// 3.0 for backwards compatibility with previous alpha-based intensity
					vec3 bloom = 3.0 * bloomStrength * (
						lerpBloomFactor( bloomFactors[ 0 ] ) * bloomTintColors[ 0 ] * texture2D( blurTexture1, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 1 ] ) * bloomTintColors[ 1 ] * texture2D( blurTexture2, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 2 ] ) * bloomTintColors[ 2 ] * texture2D( blurTexture3, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 3 ] ) * bloomTintColors[ 3 ] * texture2D( blurTexture4, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 4 ] ) * bloomTintColors[ 4 ] * texture2D( blurTexture5, vUv ).rgb
					);

					float bloomAlpha = max( bloom.r, max( bloom.g, bloom.b ) );
					gl_FragColor = vec4( bloom, bloomAlpha );

				}`})}}j9.BlurDirectionX=new L0(1,0);j9.BlurDirectionY=new L0(0,1);var E6={name:"OutputShader",uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
		precision highp float;

		uniform mat4 modelViewMatrix;
		uniform mat4 projectionMatrix;

		attribute vec3 position;
		attribute vec2 uv;

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		precision highp float;

		uniform sampler2D tDiffuse;

		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>

		varying vec2 vUv;

		void main() {

			gl_FragColor = texture2D( tDiffuse, vUv );

			// tone mapping

			#ifdef LINEAR_TONE_MAPPING

				gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );

			#elif defined( REINHARD_TONE_MAPPING )

				gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );

			#elif defined( CINEON_TONE_MAPPING )

				gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );

			#elif defined( ACES_FILMIC_TONE_MAPPING )

				gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );

			#elif defined( AGX_TONE_MAPPING )

				gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );

			#elif defined( NEUTRAL_TONE_MAPPING )

				gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );

			#elif defined( CUSTOM_TONE_MAPPING )

				gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );

			#endif

			// color space

			#ifdef SRGB_TRANSFER

				gl_FragColor = sRGBTransferOETF( gl_FragColor );

			#endif

		}`};class lZ extends U8{constructor(){super();this.isOutputPass=!0,this.uniforms=V8.clone(E6.uniforms),this.material=new Q6({name:E6.name,uniforms:this.uniforms,vertexShader:E6.vertexShader,fragmentShader:E6.fragmentShader}),this._fsQuad=new S9(this.material),this._outputColorSpace=null,this._toneMapping=null}render(J,Q,$){if(this.uniforms.tDiffuse.value=$.texture,this.uniforms.toneMappingExposure.value=J.toneMappingExposure,this._outputColorSpace!==J.outputColorSpace||this._toneMapping!==J.toneMapping){if(this._outputColorSpace=J.outputColorSpace,this._toneMapping=J.toneMapping,this.material.defines={},g0.getTransfer(this._outputColorSpace)===e0)this.material.defines.SRGB_TRANSFER="";if(this._toneMapping===f7)this.material.defines.LINEAR_TONE_MAPPING="";else if(this._toneMapping===b7)this.material.defines.REINHARD_TONE_MAPPING="";else if(this._toneMapping===x7)this.material.defines.CINEON_TONE_MAPPING="";else if(this._toneMapping===g7)this.material.defines.ACES_FILMIC_TONE_MAPPING="";else if(this._toneMapping===m7)this.material.defines.AGX_TONE_MAPPING="";else if(this._toneMapping===l7)this.material.defines.NEUTRAL_TONE_MAPPING="";else if(this._toneMapping===p7)this.material.defines.CUSTOM_TONE_MAPPING="";this.material.needsUpdate=!0}if(this.renderToScreen===!0)J.setRenderTarget(null),this._fsQuad.render(J);else{if(J.setRenderTarget(Q),this.clear)J.clear(J.autoClearColor,J.autoClearDepth,J.autoClearStencil);this._fsQuad.render(J)}}dispose(){this.material.dispose(),this._fsQuad.dispose()}}class N6 extends r0{constructor(J,Q={}){super(J);this.isReflector=!0,this.type="Reflector",this.forceUpdate=!1,this._reflectionCameras=new WeakMap;let $=this,Z=Q.color!==void 0?new R0(Q.color):new R0(8355711),W=Q.textureWidth||512,K=Q.textureHeight||512,X=Q.clipBias||0,H=Q.shader||N6.ReflectorShader,Y=Q.multisample!==void 0?Q.multisample:4,U=new Z8,G=new v,E=new v,N=new v,F=new v0,L=new v(0,0,-1),V=new a0,q=new v,O=new v,z=new a0,_=new v0,k=new VJ(W,K,{samples:Y,type:PJ}),C=new NJ({name:H.name!==void 0?H.name:"unspecified",uniforms:V8.clone(H.uniforms),fragmentShader:H.fragmentShader,vertexShader:H.vertexShader});C.uniforms.tDiffuse.value=k.texture,C.uniforms.color.value=Z,C.uniforms.textureMatrix.value=_,this.material=C,this.onBeforeRender=function(w,R,B){let T=this.getReflectionCamera(B);if(E.setFromMatrixPosition($.matrixWorld),N.setFromMatrixPosition(B.matrixWorld),F.extractRotation($.matrixWorld),G.set(0,0,1),G.applyMatrix4(F),q.subVectors(E,N),q.dot(G)>0===!0&&this.forceUpdate===!1)return;q.reflect(G).negate(),q.add(E),F.extractRotation(B.matrixWorld),L.set(0,0,-1),L.applyMatrix4(F),L.add(N),O.subVectors(E,L),O.reflect(G).negate(),O.add(E),T.position.copy(q),T.up.set(0,1,0),T.up.applyMatrix4(F),T.up.reflect(G),T.lookAt(O),T.far=B.far,T.updateMatrixWorld(),T.projectionMatrix.copy(B.projectionMatrix),T.projectionMatrix.elements[8]*=-1,T.projectionMatrix.elements[12]*=-1,_.set(0.5,0,0,0.5,0,0.5,0,0.5,0,0,0.5,0.5,0,0,0,1),_.multiply(T.projectionMatrix),_.multiply(T.matrixWorldInverse),_.multiply($.matrixWorld),U.setFromNormalAndCoplanarPoint(G,E),U.applyMatrix4(T.matrixWorldInverse),V.set(U.normal.x,U.normal.y,U.normal.z,U.constant);let A=T.projectionMatrix;if(T.isOrthographicCamera)z.x=(Math.sign(V.x)+A.elements[8])/A.elements[0],z.y=(Math.sign(V.y)+A.elements[9])/A.elements[5],z.z=-B.far,z.w=1;else z.x=(Math.sign(V.x)+A.elements[8])/A.elements[0],z.y=(Math.sign(V.y)+A.elements[9])/A.elements[5],z.z=-1,z.w=(1+A.elements[10])/A.elements[14];if(V.multiplyScalar(2/V.dot(z)),A.elements[2]=V.x,A.elements[6]=V.y,T.isOrthographicCamera)A.elements[10]=V.z-X,A.elements[14]=V.w-1;else A.elements[10]=V.z+1-X,A.elements[14]=V.w;$.visible=!1;let g=w.getRenderTarget(),i=w.xr.enabled,P=w.shadowMap.autoUpdate;if(w.xr.enabled=!1,w.shadowMap.autoUpdate=!1,w.setRenderTarget(k),w.state.buffers.depth.setMask(!0),w.autoClear===!1)w.clear();w.render(R,T),w.xr.enabled=i,w.shadowMap.autoUpdate=P,w.setRenderTarget(g);let c=B.viewport;if(c!==void 0)w.state.viewport(c);$.visible=!0,this.forceUpdate=!1},this.getRenderTarget=function(){return k},this.dispose=function(){k.dispose(),$.material.dispose()},this.getReflectionCamera=function(w){let R=this._reflectionCameras.get(w);if(R===void 0)R=w.clone(),this._reflectionCameras.set(w,R);return R}}}N6.ReflectorShader={name:"ReflectorShader",uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null}},vertexShader:`
		uniform mat4 textureMatrix;
		varying vec4 vUv;

		#include <common>
		#include <logdepthbuf_pars_vertex>

		void main() {

			vUv = textureMatrix * vec4( position, 1.0 );

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

			#include <logdepthbuf_vertex>

		}`,fragmentShader:`
		uniform vec3 color;
		uniform sampler2D tDiffuse;
		varying vec4 vUv;

		#include <logdepthbuf_pars_fragment>

		float blendOverlay( float base, float blend ) {

			return( base < 0.5 ? ( 2.0 * base * blend ) : ( 1.0 - 2.0 * ( 1.0 - base ) * ( 1.0 - blend ) ) );

		}

		vec3 blendOverlay( vec3 base, vec3 blend ) {

			return vec3( blendOverlay( base.r, blend.r ), blendOverlay( base.g, blend.g ), blendOverlay( base.b, blend.b ) );

		}

		void main() {

			#include <logdepthbuf_fragment>

			vec4 base = texture2DProj( tDiffuse, vUv );
			gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );

			#include <tonemapping_fragment>
			#include <colorspace_fragment>

		}`};var GJ=new pJ,yQ=new v,MH=new L0,VH=new L0,kH=new L0;class dZ{constructor(J){this.geometry=J.geometry,this.randomFunction=Math.random,this.indexAttribute=this.geometry.index,this.positionAttribute=this.geometry.getAttribute("position"),this.normalAttribute=this.geometry.getAttribute("normal"),this.colorAttribute=this.geometry.getAttribute("color"),this.uvAttribute=this.geometry.getAttribute("uv"),this.weightAttribute=null,this.distribution=null}setWeightAttribute(J){return this.weightAttribute=J?this.geometry.getAttribute(J):null,this}build(){let J=this.indexAttribute,Q=this.positionAttribute,$=this.weightAttribute,Z=J?J.count/3:Q.count/3,W=new Float32Array(Z);for(let H=0;H<Z;H++){let Y=1,U=3*H,G=3*H+1,E=3*H+2;if(J)U=J.getX(U),G=J.getX(G),E=J.getX(E);if($)Y=$.getX(U)+$.getX(G)+$.getX(E);GJ.a.fromBufferAttribute(Q,U),GJ.b.fromBufferAttribute(Q,G),GJ.c.fromBufferAttribute(Q,E),Y*=GJ.getArea(),W[H]=Y}let K=new Float32Array(Z),X=0;for(let H=0;H<Z;H++)X+=W[H],K[H]=X;return this.distribution=K,this}setRandomGenerator(J){return this.randomFunction=J,this}sample(J,Q,$,Z){let W=this._sampleFaceIndex();return this._sampleFace(W,J,Q,$,Z)}_sampleFaceIndex(){let J=this.distribution[this.distribution.length-1];return this._binarySearch(this.randomFunction()*J)}_binarySearch(J){let Q=this.distribution,$=0,Z=Q.length-1,W=-1;while($<=Z){let K=Math.ceil(($+Z)/2);if(K===0||Q[K-1]<=J&&Q[K]>J){W=K;break}else if(J<Q[K])Z=K-1;else $=K+1}return W}_sampleFace(J,Q,$,Z,W){let K=this.randomFunction(),X=this.randomFunction();if(K+X>1)K=1-K,X=1-X;let H=this.indexAttribute,Y=J*3,U=J*3+1,G=J*3+2;if(H)Y=H.getX(Y),U=H.getX(U),G=H.getX(G);if(GJ.a.fromBufferAttribute(this.positionAttribute,Y),GJ.b.fromBufferAttribute(this.positionAttribute,U),GJ.c.fromBufferAttribute(this.positionAttribute,G),Q.set(0,0,0).addScaledVector(GJ.a,K).addScaledVector(GJ.b,X).addScaledVector(GJ.c,1-(K+X)),$!==void 0)if(this.normalAttribute!==void 0)GJ.a.fromBufferAttribute(this.normalAttribute,Y),GJ.b.fromBufferAttribute(this.normalAttribute,U),GJ.c.fromBufferAttribute(this.normalAttribute,G),$.set(0,0,0).addScaledVector(GJ.a,K).addScaledVector(GJ.b,X).addScaledVector(GJ.c,1-(K+X)).normalize();else GJ.getNormal($);if(Z!==void 0&&this.colorAttribute!==void 0)GJ.a.fromBufferAttribute(this.colorAttribute,Y),GJ.b.fromBufferAttribute(this.colorAttribute,U),GJ.c.fromBufferAttribute(this.colorAttribute,G),yQ.set(0,0,0).addScaledVector(GJ.a,K).addScaledVector(GJ.b,X).addScaledVector(GJ.c,1-(K+X)),Z.r=yQ.x,Z.g=yQ.y,Z.b=yQ.z;if(W!==void 0&&this.uvAttribute!==void 0)MH.fromBufferAttribute(this.uvAttribute,Y),VH.fromBufferAttribute(this.uvAttribute,U),kH.fromBufferAttribute(this.uvAttribute,G),W.set(0,0).addScaledVector(MH,K).addScaledVector(VH,X).addScaledVector(kH,1-(K+X));return this}}var uZ=`
  varying vec3 vObj;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vObj = position;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;var BH=`
  
  uniform float uTime;
  uniform float uScanY;      // object-space height of the scanning beam
  uniform float uScanAlpha;
  uniform float uClipY;      // object-space height of the platform top
  uniform float uIntro;      // 0..1 boot-up
  uniform vec3 uEyeL;
  uniform vec3 uEyeR;
  varying vec3 vObj;
  varying vec3 vN;
  varying vec3 vV;
  
  uniform float uLight;
  vec4 holoOut(vec3 col) {
    if (uLight > 0.5) {
      float a = clamp(max(col.r, max(col.g, col.b)) * 1.15, 0.0, 0.95);
      vec3 ink = mix(vec3(0.02, 0.16, 0.62), vec3(0.0, 0.42, 0.95), clamp(col.g * 0.9, 0.0, 1.0));
      return vec4(ink, a);
    }
    return vec4(col, 1.0);
  }

  
  float gridLine(float v, float width) {
    float d = abs(fract(v - 0.5) - 0.5);
    float fw = max(fwidth(v), 1e-4);
    return 1.0 - smoothstep(width * fw, (width + 1.25) * fw, d);
  }


  float scanBand(float y) {
    float dy = y - uScanY;
    return exp(-dy * dy / 0.0022) * uScanAlpha;
  }
  float scanTrail(float y) {
    float dy = y - uScanY;
    return (dy > 0.0 ? exp(-dy * 3.0) : exp(dy * 16.0)) * uScanAlpha;
  }
  float eyeMask(out float ring) {
    float d = min(length(vObj - uEyeL), length(vObj - uEyeR));
    ring = 1.0 - smoothstep(0.0, 0.035, abs(d - 0.2));
    return smoothstep(0.17, 0.045, d);
  }
  float introMask() {
    // boot-up reveal sweeps from the shoulders to the crown
    float h = mix(uClipY - 0.2, 4.2, uIntro);
    return smoothstep(h + 0.25, h - 0.25, vObj.y);
  }

  void main() {
    if (vObj.y < uClipY) discard;
    vec3 n = normalize(vN);
    vec3 v = normalize(vV);
    float facing = abs(dot(n, v));
    float fres = pow(1.0 - facing, 2.2);
    float key = max(dot(n, normalize(vec3(0.35, 0.55, 0.75))), 0.0);   // fake key light to read the features

    // Contour grid that follows the real surface: latitude rings + meridians around the neck axis
    float lat = gridLine(vObj.y * 9.0, 0.4);
    float lon = gridLine(atan(vObj.x, vObj.z) * 10.0, 0.4);
    float grid = max(lat, lon);

    float pulse = 0.62 + 0.38 * sin(uTime * 2.1 - vObj.y * 1.7);
    float band = scanBand(vObj.y);
    float trail = scanTrail(vObj.y);
    float ring;
    float iris = eyeMask(ring);
    float eyePulse = 0.75 + 0.25 * sin(uTime * 3.2);

    vec3 deep = vec3(0.03, 0.16, 0.62);
    vec3 cyan = vec3(0.22, 0.72, 1.0);
    vec3 white = vec3(0.72, 0.94, 1.0);

    vec3 col = deep * (0.06 + 0.30 * key) + cyan * fres * 0.6;
    col += cyan * grid * (0.16 + 0.30 * key + 0.35 * fres) * pulse;
    vec3 beam = vec3(0.18, 0.62, 1.0);
    col += beam * band * (0.16 + 0.55 * grid) + white * band * grid * 0.18 + cyan * trail * (0.02 + 0.22 * grid);
    col += white * (iris * 2.4 + ring * 0.9) * eyePulse;

    float baseGlow = 1.0 - smoothstep(uClipY, uClipY + 0.9, vObj.y);
    col += cyan * baseGlow * 0.35;

    // keep the crown from blowing out (grazing fresnel + scan start)
    col *= mix(1.0, 0.55, smoothstep(2.6, 3.9, vObj.y));
    col *= introMask();
    gl_FragColor = holoOut(col);
  }
`,zH=`
  
  uniform float uTime;
  uniform float uScanY;      // object-space height of the scanning beam
  uniform float uScanAlpha;
  uniform float uClipY;      // object-space height of the platform top
  uniform float uIntro;      // 0..1 boot-up
  uniform vec3 uEyeL;
  uniform vec3 uEyeR;
  varying vec3 vObj;
  varying vec3 vN;
  varying vec3 vV;
  
  uniform float uLight;
  vec4 holoOut(vec3 col) {
    if (uLight > 0.5) {
      float a = clamp(max(col.r, max(col.g, col.b)) * 1.15, 0.0, 0.95);
      vec3 ink = mix(vec3(0.02, 0.16, 0.62), vec3(0.0, 0.42, 0.95), clamp(col.g * 0.9, 0.0, 1.0));
      return vec4(ink, a);
    }
    return vec4(col, 1.0);
  }

  
  float gridLine(float v, float width) {
    float d = abs(fract(v - 0.5) - 0.5);
    float fw = max(fwidth(v), 1e-4);
    return 1.0 - smoothstep(width * fw, (width + 1.25) * fw, d);
  }


  float scanBand(float y) {
    float dy = y - uScanY;
    return exp(-dy * dy / 0.0022) * uScanAlpha;
  }
  float scanTrail(float y) {
    float dy = y - uScanY;
    return (dy > 0.0 ? exp(-dy * 3.0) : exp(dy * 16.0)) * uScanAlpha;
  }
  float eyeMask(out float ring) {
    float d = min(length(vObj - uEyeL), length(vObj - uEyeR));
    ring = 1.0 - smoothstep(0.0, 0.035, abs(d - 0.2));
    return smoothstep(0.17, 0.045, d);
  }
  float introMask() {
    // boot-up reveal sweeps from the shoulders to the crown
    float h = mix(uClipY - 0.2, 4.2, uIntro);
    return smoothstep(h + 0.25, h - 0.25, vObj.y);
  }

  void main() {
    if (vObj.y < uClipY) discard;
    vec3 n = normalize(vN);
    float facing = abs(dot(n, normalize(vV)));
    float fres = pow(1.0 - facing, 1.6);
    float key = max(dot(n, normalize(vec3(0.35, 0.55, 0.75))), 0.0);
    float pulse = 0.55 + 0.45 * sin(uTime * 1.6 + vObj.y * 2.4 - vObj.x * 1.3);
    float band = scanBand(vObj.y);
    float trail = scanTrail(vObj.y);
    vec3 cyan = vec3(0.18, 0.62, 1.0);
    vec3 col = cyan * (0.02 + 0.05 * key + 0.11 * fres) * pulse;
    col += vec3(0.25, 0.7, 1.0) * (band * 0.32 + trail * 0.06);
    col *= mix(1.0, 0.55, smoothstep(2.6, 3.9, vObj.y));
    col *= introMask();
    gl_FragColor = holoOut(col);
  }
`,_H=`
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uScanY;
  uniform float uScanAlpha;
  uniform float uIntro;
  uniform float uClipY;
  attribute float aRandom;
  varying float vAlpha;
  varying float vScan;
  void main() {
    vec3 pos = position;
    // Particle wobble + scatter-in technique adapted from keldevca/Particle-face-webgl (MIT)
    float f = 0.7 + aRandom * 0.4;
    float amp = 0.006 + aRandom * 0.008;
    pos.x += sin(uTime * f + aRandom * 6.28) * amp;
    pos.y += cos(uTime * f * 0.8 + aRandom * 3.14) * amp;
    pos.z += sin(uTime * f * 0.6 + aRandom * 1.57) * amp;

    float p = clamp((uIntro - aRandom * 0.45) / 0.55, 0.0, 1.0);
    p = p * p * (3.0 - 2.0 * p);
    vec3 scatter = vec3(sin(aRandom * 123.0) * 9.0, -6.0 - aRandom * 6.0, cos(aRandom * 321.0) * 9.0);
    pos = mix(scatter, pos, p);

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    float dy = position.y - uScanY;
    vScan = exp(-dy * dy / 0.006) * uScanAlpha * 0.5;
    vAlpha = (0.35 + 0.65 * fract(aRandom * 17.0 + uTime * 0.35)) * step(uClipY, position.y);
    gl_PointSize = clamp((1.2 + aRandom * 1.3 + vScan * 1.0) * uPixelRatio * (11.0 / -mv.z), 1.0, 7.0);
    gl_Position = projectionMatrix * mv;
  }
`,cZ=`
  varying float vAlpha;
  varying float vScan;
  
  uniform float uLight;
  vec4 holoOut(vec3 col) {
    if (uLight > 0.5) {
      float a = clamp(max(col.r, max(col.g, col.b)) * 1.15, 0.0, 0.95);
      vec3 ink = mix(vec3(0.02, 0.16, 0.62), vec3(0.0, 0.42, 0.95), clamp(col.g * 0.9, 0.0, 1.0));
      return vec4(ink, a);
    }
    return vec4(col, 1.0);
  }

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.0, d);
    vec3 col = mix(vec3(0.3, 0.75, 1.0), vec3(0.85, 0.97, 1.0), vScan) * a * vAlpha * (0.38 + vScan * 0.6);
    gl_FragColor = holoOut(col);
  }
`,IH=`
  uniform float uTime;
  uniform float uPixelRatio;
  attribute vec4 aSeed;   // radius, angle, height, speed
  varying float vAlpha;
  varying float vScan;
  void main() {
    float ang = aSeed.y + uTime * (0.08 + aSeed.w * 0.12);
    float h = mod(aSeed.z + uTime * (0.05 + aSeed.w * 0.12), 3.8);
    vec3 pos = vec3(cos(ang) * aSeed.x, h - 0.2, sin(ang) * aSeed.x * 0.75);
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    vAlpha = smoothstep(0.0, 0.6, h) * smoothstep(3.8, 2.6, h) * (0.4 + 0.6 * sin(uTime * (1.0 + aSeed.w * 2.0) + aSeed.y * 9.0) * 0.5 + 0.3);
    vScan = 0.0;
    gl_PointSize = clamp((1.4 + aSeed.w * 2.6) * uPixelRatio * (11.0 / -mv.z), 1.0, 8.0);
    gl_Position = projectionMatrix * mv;
  }
`,c8=`
  varying vec2 vUv;
  varying vec3 vWorld;
  void main() {
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`,nZ=`
  uniform vec3 uColor;
  uniform float uRadius;
  uniform float uWidth;
  uniform float uSegments;
  uniform float uDuty;
  uniform float uArcs;
  uniform float uArcLen;
  uniform float uOpacity;
  uniform float uTicks;
  varying vec2 vUv;
  
  uniform float uLight;
  vec4 holoOut(vec3 col) {
    if (uLight > 0.5) {
      float a = clamp(max(col.r, max(col.g, col.b)) * 1.15, 0.0, 0.95);
      vec3 ink = mix(vec3(0.02, 0.16, 0.62), vec3(0.0, 0.42, 0.95), clamp(col.g * 0.9, 0.0, 1.0));
      return vec4(ink, a);
    }
    return vec4(col, 1.0);
  }

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float an = atan(p.y, p.x) / 6.2831853 + 0.5;
    float aa = fwidth(r) * 1.5;
    float ring = 1.0 - smoothstep(uWidth, uWidth + aa, abs(r - uRadius));
    float seg = uSegments > 0.0 ? step(fract(an * uSegments), uDuty) : 1.0;
    float arcs = uArcs > 0.0 ? step(fract(an * uArcs), uArcLen) : 1.0;
    float ticks = uTicks > 0.0
      ? step(fract(an * uTicks), 0.25) * (1.0 - smoothstep(0.0, aa + 0.012, abs(r - (uRadius - uWidth - 0.03)))) * 0.7
      : 0.0;
    float glow = exp(-abs(r - uRadius) * 30.0) * 0.4;
    float v = (ring * seg + glow) * arcs + ticks * arcs;
    gl_FragColor = holoOut(uColor * v * uOpacity);
  }
`,CH=`
  uniform vec2 uSize;
  uniform float uTime;
  varying vec2 vUv;
  
  uniform float uLight;
  vec4 holoOut(vec3 col) {
    if (uLight > 0.5) {
      float a = clamp(max(col.r, max(col.g, col.b)) * 1.15, 0.0, 0.95);
      vec3 ink = mix(vec3(0.02, 0.16, 0.62), vec3(0.0, 0.42, 0.95), clamp(col.g * 0.9, 0.0, 1.0));
      return vec4(ink, a);
    }
    return vec4(col, 1.0);
  }

  void main() {
    vec2 p = vUv * uSize;
    float dx = min(p.x, uSize.x - p.x);
    float dy = min(p.y, uSize.y - p.y);
    float d = min(dx, dy);
    float aa = fwidth(d) * 1.5;
    float line = 1.0 - smoothstep(0.012, 0.012 + aa, d);
    float L = 0.34;
    float corner = step(dx, L) * step(dy, L);
    float bracket = (1.0 - smoothstep(0.022, 0.022 + aa, d)) * corner;
    // side bars (left / right, centred)
    float side = step(abs(p.y - uSize.y * 0.5), 0.32) * step(abs(dx - 0.06), 0.018);
    float sideDash = step(fract(p.y * 9.0 - uTime * 0.8), 0.6);
    // faint inner tint
    float inner = 0.03 * (1.0 - smoothstep(0.0, 1.2, d));
    vec3 c = vec3(0.25, 0.7, 1.0);
    vec3 col = c * (line * 0.22 + bracket * 1.3 + side * sideDash * 0.9 + inner);
    gl_FragColor = holoOut(col);
  }
`,wH=`
  uniform float uTime;
  uniform float uAccent;     // 0 = cyan, 1 = add purple accent ring
  uniform float uBright;
  varying vec2 vUv;
  
  uniform float uLight;
  vec4 holoOut(vec3 col) {
    if (uLight > 0.5) {
      float a = clamp(max(col.r, max(col.g, col.b)) * 1.15, 0.0, 0.95);
      vec3 ink = mix(vec3(0.02, 0.16, 0.62), vec3(0.0, 0.42, 0.95), clamp(col.g * 0.9, 0.0, 1.0));
      return vec4(ink, a);
    }
    return vec4(col, 1.0);
  }

  
  float gridLine(float v, float width) {
    float d = abs(fract(v - 0.5) - 0.5);
    float fw = max(fwidth(v), 1e-4);
    return 1.0 - smoothstep(width * fw, (width + 1.25) * fw, d);
  }

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float a = atan(p.y, p.x);
    vec3 cyan = vec3(0.25, 0.78, 1.0);
    vec3 blue = vec3(0.12, 0.38, 1.0);
    vec3 purple = vec3(0.55, 0.3, 1.0);
    float rings = gridLine(r * 7.0, 0.3) * 0.22;
    float ticks = step(fract(a / 6.2831853 * 72.0), 0.4) * step(0.84, r) * step(r, 0.92) * 0.4;
    float edge = smoothstep(0.93, 1.0, r) * 0.9;
    float center = exp(-r * r * 9.0) * 0.7;
    float wave = (1.0 - smoothstep(0.0, 0.035, abs(r - fract(uTime * 0.32)))) * (1.0 - r) * 0.8;
    float comet = pow(max(0.0, cos(a - uTime * 1.4)), 60.0) * (1.0 - smoothstep(0.0, 0.04, abs(r - 0.72))) * 1.6;
    float accent = uAccent * (1.0 - smoothstep(0.0, 0.025, abs(r - 0.6))) * (0.6 + 0.4 * sin(uTime * 2.0 + a * 3.0));
    vec3 col = vec3(0.01, 0.03, 0.10);
    col += cyan * (rings + ticks + edge) * uBright + blue * center + cyan * (wave + comet) + purple * accent;
    gl_FragColor = holoOut(col);
    if (uLight < 0.5) gl_FragColor.a = 1.0;
  }
`,PH=`
  uniform float uTime;
  uniform float uSpeed;
  uniform vec3 uEdge;
  uniform vec3 uEdge2;
  varying vec2 vUv;
  
  uniform float uLight;
  vec4 holoOut(vec3 col) {
    if (uLight > 0.5) {
      float a = clamp(max(col.r, max(col.g, col.b)) * 1.15, 0.0, 0.95);
      vec3 ink = mix(vec3(0.02, 0.16, 0.62), vec3(0.0, 0.42, 0.95), clamp(col.g * 0.9, 0.0, 1.0));
      return vec4(ink, a);
    }
    return vec4(col, 1.0);
  }

  void main() {
    float y = vUv.y;
    float a = vUv.x * 6.2831853;
    float top = smoothstep(0.8, 1.0, y);
    float bottom = smoothstep(0.3, 0.0, y);
    float stripes = step(fract(vUv.x * 64.0), 0.45) * step(0.38, y) * step(y, 0.62) * 0.22;
    float comet = pow(max(0.0, cos(a - uTime * uSpeed)), 24.0);
    vec3 col = vec3(0.012, 0.035, 0.11);
    col += uEdge * (top * 0.75 + stripes) + uEdge2 * bottom * 0.5 + uEdge * comet * (0.5 + top);
    gl_FragColor = holoOut(col);
    if (uLight < 0.5) gl_FragColor.a = 1.0;
  }
`,AH=`
  uniform float uTime;
  varying vec2 vUv;
  
  uniform float uLight;
  vec4 holoOut(vec3 col) {
    if (uLight > 0.5) {
      float a = clamp(max(col.r, max(col.g, col.b)) * 1.15, 0.0, 0.95);
      vec3 ink = mix(vec3(0.02, 0.16, 0.62), vec3(0.0, 0.42, 0.95), clamp(col.g * 0.9, 0.0, 1.0));
      return vec4(ink, a);
    }
    return vec4(col, 1.0);
  }

  void main() {
    float y = vUv.y;
    float fall = pow(1.0 - y, 2.2);
    float stripes = 0.65 + 0.35 * step(fract(y * 7.0 - uTime * 0.5), 0.5);
    float seams = 0.6 + 0.4 * pow(abs(sin(vUv.x * 3.14159 * 24.0)), 8.0);
    vec3 col = vec3(0.16, 0.5, 1.0) * fall * stripes * seams * 0.07;
    gl_FragColor = holoOut(col);
  }
`,TH=`
  uniform float uAlpha;
  varying vec2 vUv;
  
  uniform float uLight;
  vec4 holoOut(vec3 col) {
    if (uLight > 0.5) {
      float a = clamp(max(col.r, max(col.g, col.b)) * 1.15, 0.0, 0.95);
      vec3 ink = mix(vec3(0.02, 0.16, 0.62), vec3(0.0, 0.42, 0.95), clamp(col.g * 0.9, 0.0, 1.0));
      return vec4(ink, a);
    }
    return vec4(col, 1.0);
  }

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float rim = exp(-pow((r - 0.62) / 0.05, 2.0));
    float fill = exp(-r * r * 3.5) * 0.18;
    float outer = exp(-pow((r - 0.86) / 0.015, 2.0)) * 0.5;
    vec3 col = vec3(0.4, 0.85, 1.0) * (rim * 0.9 + fill + outer) * uAlpha;
    gl_FragColor = holoOut(col);
  }
`,SH=`
  uniform float uTime;
  uniform vec2 uCenter;
  uniform vec3 uBase;
  varying vec2 vUv;
  varying vec3 vWorld;
  
  uniform float uLight;
  vec4 holoOut(vec3 col) {
    if (uLight > 0.5) {
      float a = clamp(max(col.r, max(col.g, col.b)) * 1.15, 0.0, 0.95);
      vec3 ink = mix(vec3(0.02, 0.16, 0.62), vec3(0.0, 0.42, 0.95), clamp(col.g * 0.9, 0.0, 1.0));
      return vec4(ink, a);
    }
    return vec4(col, 1.0);
  }

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec2 p = vWorld.xy - uCenter;
    float glow = exp(-dot(p * vec2(0.22, 0.3), p * vec2(0.22, 0.3)) * 2.0);
    float shafts = pow(abs(sin(vWorld.x * 2.3 + sin(vWorld.x * 0.6 + uTime * 0.15) * 2.0)), 60.0)
                 * exp(-abs(p.y) * 0.35) * exp(-abs(p.x) * 0.16);
    vec2 cell = floor(vWorld.xy * 3.0);
    float h = hash(cell);
    vec2 f = fract(vWorld.xy * 3.0) - 0.5;
    float speck = step(0.965, h) * smoothstep(0.12, 0.0, length(f)) * (0.5 + 0.5 * sin(uTime * (1.0 + h * 3.0) + h * 40.0));
    float beams = pow(abs(sin(vWorld.x * 0.9 + 0.4)), 140.0) * exp(-abs(p.x) * 0.22) * (0.7 + 0.3 * sin(uTime * 0.8 + vWorld.x));
    // keep streaks out from behind the head so they don't read as a line through the face
    float clearCenter = smoothstep(1.3, 2.4, abs(vWorld.x));
    shafts *= clearCenter;
    beams *= clearCenter;
    float flare = exp(-abs(p.y) * 3.0) * exp(-abs(p.x) * 0.35) * 0.08;
    vec3 col = uBase + vec3(0.02, 0.06, 0.2) * glow * 0.12 + vec3(0.12, 0.42, 1.0) * (shafts * 0.9 + beams * 1.1) * (0.4 + glow)
             + vec3(0.1, 0.35, 0.95) * flare + vec3(0.4, 0.7, 1.0) * speck * 0.8 * glow;
    if (uLight > 0.5) {
      gl_FragColor = vec4(mix(vec3(0.78, 0.85, 0.97), vec3(0.92, 0.95, 1.0), glow) - vec3(0.15, 0.1, 0.0) * shafts, 1.0);
      return;
    }
    gl_FragColor = vec4(col, 1.0);
  }
`,jH=`
  uniform mat4 textureMatrix;
  varying vec4 vUvProj;
  varying vec3 vWorld;
  void main() {
    vUvProj = textureMatrix * vec4(position, 1.0);
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`,vH=`
  uniform vec3 color;
  uniform sampler2D tDiffuse;
  uniform float uTime;
  uniform float uLight;
  uniform vec3 uFloorBase;
  uniform vec3 uBase;
  varying vec4 vUvProj;
  varying vec3 vWorld;
  
  float gridLine(float v, float width) {
    float d = abs(fract(v - 0.5) - 0.5);
    float fw = max(fwidth(v), 1e-4);
    return 1.0 - smoothstep(width * fw, (width + 1.25) * fw, d);
  }

  float hash(float n) { return fract(sin(n) * 43758.5453); }
  void main() {
    vec2 p = vWorld.xz;
    float r = length(p);
    vec3 refl = texture2DProj(tDiffuse, vUvProj).rgb;
    float fade = exp(-r * 0.2);
    float gx = gridLine(p.x * 1.4, 0.3);
    float gz = gridLine(p.y * 1.4, 0.3);
    float grid = max(gx, gz);
    // light pulses travelling outward along the grid lines
    float lane = floor(p.x * 1.4 + 0.5);
    float runner = smoothstep(0.92, 1.0, fract(p.y * 0.18 - uTime * 0.35 + hash(lane) * 7.0)) * gx;
    float laneZ = floor(p.y * 1.4 + 0.5);
    float runnerX = smoothstep(0.94, 1.0, fract(abs(p.x) * 0.2 - uTime * 0.3 + hash(laneZ + 31.0) * 5.0)) * gz;
    float halo = exp(-pow(max(r - 1.45, 0.0), 2.0) * 1.5) * smoothstep(1.2, 1.5, r) * 0.35;
    float underGlow = exp(-r * r * 0.35) * 0.14;
    vec3 blue = vec3(0.12, 0.42, 1.0);
    // #000A26 floor fading into the #000410 main background towards the horizon
    vec3 col = mix(uFloorBase, uBase, smoothstep(1.2, 3.5, r)) + refl * 0.04 * smoothstep(5.0, 1.0, r);
    col += blue * grid * 0.2 * fade + vec3(0.35, 0.8, 1.0) * (runner + runnerX) * 0.9 * fade;
    col += vec3(0.3, 0.75, 1.0) * halo + blue * underGlow;
    if (uLight > 0.5) {
      vec3 base = vec3(0.80, 0.86, 0.97);
      float ink = clamp(grid * 0.35 * fade + (runner + runnerX) * 0.6 * fade + halo * 0.6, 0.0, 1.0);
      vec3 c = mix(base, vec3(0.1, 0.35, 0.9), ink) - vec3(0.25) * (1.0 - clamp(dot(refl, vec3(0.33)) * 2.0, 0.0, 1.0)) * 0.0;
      gl_FragColor = vec4(mix(c, refl, 0.25 * smoothstep(5.0, 1.0, r)), 1.0);
      return;
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;var q6=0.35,D7=-0.6,pH=0.86,iN=3.97,oN=-(pH-D7*q6)/q6,yH=new v(-0.7,1.45,1.86),hH=new v(0.62,1.45,1.86),fH=-0.74,sZ=0.76,bH=0.78,xH=new v(0,0.45,0),aN=10.8,gH=l8.degToRad(6.5);class rN{container;renderer;scene=new XQ;camera=new wJ(30,1,0.1,100);composer;bloom;timer=new F7;resizeObserver;disposed=!1;active=!0;visible=!0;reducedMotion=window.matchMedia("(prefers-reduced-motion: reduce)").matches;theme;holoMaterials=[];solidMaterials=[];timeUniforms=[];headGroup=new mJ;headUniforms={};scanDisc;scanning=!1;scanDiscMat;rings=[];platformLayers=[];floorHalo;floor;pointsUniforms=[];elapsed=0;frame=0;stats={vertices:0,triangles:0,box:new v};intro=0;constructor(J,Q){this.container=J,this.theme=Q.theme,this.renderer=new PZ({antialias:!0,alpha:!1,powerPreference:"high-performance"}),this.renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.75)),this.renderer.outputColorSpace=M8,this.renderer.toneMapping=W8,this.renderer.domElement.className="block h-full w-full",this.renderer.domElement.setAttribute("aria-hidden","true"),J.appendChild(this.renderer.domElement),this.scene.background=new R0(1040),this.composer=new pZ(this.renderer),this.composer.addPass(new mZ(this.scene,this.camera)),this.bloom=new j9(new L0(512,512),0.7,0.15,0.42),this.composer.addPass(this.bloom),this.composer.addPass(new lZ),this.buildBackdrop(),this.buildFloor(),this.buildPlatform(),this.buildHud(),this.buildAmbientParticles(),this.scene.add(this.headGroup),this.resizeObserver=new ResizeObserver(()=>this.resize()),this.resizeObserver.observe(J),this.resize(),document.addEventListener("visibilitychange",this.onVisibility),this.applyTheme(),Q.onStatus?.({state:"loading"}),this.loadHead(Q.modelUrl).then(()=>Q.onStatus?.({state:"ready",vertices:this.stats.vertices,triangles:this.stats.triangles})).catch(($)=>{console.error($),Q.onStatus?.({state:"error",message:$ instanceof Error?$.message:String($)})}),this.timer.connect(document),this.renderer.setAnimationLoop(this.tick),window.__holoDebug=()=>this.debug()}setTheme(J){if(J===this.theme)return;this.theme=J,this.applyTheme()}setActive(J){this.active=J}setScanning(J){this.scanning=J}dispose(){this.disposed=!0,this.renderer.setAnimationLoop(null),this.resizeObserver.disconnect(),document.removeEventListener("visibilitychange",this.onVisibility),this.timer.dispose(),this.scene.traverse((J)=>{let Q=J;Q.geometry?.dispose();let $=Q.material;(Array.isArray($)?$:$?[$]:[]).forEach((Z)=>Z.dispose())}),this.floor?.dispose(),this.composer.dispose(),this.renderer.dispose(),this.renderer.domElement.remove(),delete window.__holoDebug}holoMaterial(J){let Q=new NJ({transparent:!0,depthWrite:!1,blending:x8,...J,uniforms:{uLight:{value:0},...J.uniforms}});if(Q.uniforms.uTime)this.timeUniforms.push(Q.uniforms.uTime);return this.holoMaterials.push(Q),Q}solidMaterial(J){let Q=new NJ({...J,uniforms:{uLight:{value:0},...J.uniforms}});if(Q.uniforms.uTime)this.timeUniforms.push(Q.uniforms.uTime);return this.solidMaterials.push(Q),Q}applyTheme(){let J=this.theme==="light"?1:0;for(let Q of this.holoMaterials)Q.uniforms.uLight.value=J,Q.blending=J?B9:x8,Q.needsUpdate=!0;for(let Q of this.solidMaterials)Q.uniforms.uLight.value=J,Q.transparent=!!J,Q.needsUpdate=!0;if(this.floor)this.floor.material.uniforms.uLight.value=J;this.scene.background.set(J?14082807:1040),this.bloom.strength=J?0.18:0.7,this.bloom.threshold=J?0.85:0.42}onVisibility=()=>{this.visible=document.visibilityState==="visible"};resize(){let J=Math.max(1,this.container.clientWidth),Q=Math.max(1,this.container.clientHeight),$=J/Q;this.camera.aspect=$;let Z=l8.degToRad(this.camera.fov/2),W=Math.atan(Math.tan(Z)*$),K=2.35/Math.tan(W),X=Math.max(aN,K);this.camera.position.set(0,xH.y+Math.sin(gH)*X,Math.cos(gH)*X),this.camera.lookAt(xH),this.camera.updateProjectionMatrix(),this.renderer.setSize(J,Q,!1),this.composer.setSize(J,Q);let H=this.renderer.getPixelRatio();this.floor?.getRenderTarget().setSize(Math.round(J*H*0.5),Math.round(Q*H*0.5));for(let Y of this.pointsUniforms)Y.value=H}buildBackdrop(){let J=this.solidMaterial({vertexShader:c8,fragmentShader:SH,uniforms:{uTime:{value:0},uCenter:{value:new L0(0,1.6)},uBase:{value:new R0(1040)}},depthWrite:!1}),Q=new r0(new H8(70,34),J);Q.position.set(0,2,-9),Q.renderOrder=-10,this.scene.add(Q)}buildFloor(){let J=new N6(new H8(40,40),{textureWidth:512,textureHeight:512,clipBias:0.003,multisample:0,shader:{name:"HoloFloor",uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null},uTime:{value:0},uLight:{value:0},uFloorBase:{value:new R0(2598)},uBase:{value:new R0(1040)}},vertexShader:jH,fragmentShader:vH}});J.rotation.x=-Math.PI/2,J.position.y=fH;let Q=J.onBeforeRender.bind(J);J.onBeforeRender=(...$)=>{let Z=this.headGroup.visible,W=this.scanDisc?.visible??!1;if(this.headGroup.visible=!1,this.scanDisc)this.scanDisc.visible=!1;if(Q(...$),this.headGroup.visible=Z,this.scanDisc)this.scanDisc.visible=W},this.timeUniforms.push(J.material.uniforms.uTime),this.floor=J,this.scene.add(J)}buildPlatform(){let J=new mJ;[[1.2,0,0.12,0.22,6281471,2780159,1],[1.42,-0.14,0.17,-0.15,4699903,8084735,0],[1.62,-0.33,0.2,0.1,4037631,3112447,1],[1.86,-0.55,0.4,-0.07,7333631,8084735,0]].map(([W,K,X,...H])=>[W*sZ,K*bH,X*bH,...H]).forEach(([W,K,X,H,Y,U,G],E)=>{let N=new mJ,F=new r0(new N7(W,W*1.01,X,128,1,!0),this.solidMaterial({vertexShader:c8,fragmentShader:PH,uniforms:{uTime:{value:0},uSpeed:{value:0.9+E*0.35},uEdge:{value:new R0(Y)},uEdge2:{value:new R0(U)}}}));F.position.y=K-X/2;let L=new r0(new J6(W,128),this.solidMaterial({vertexShader:c8,fragmentShader:wH,uniforms:{uTime:{value:0},uAccent:{value:G},uBright:{value:E===0?1.2:0.8}}}));L.rotation.x=-Math.PI/2,L.position.y=K,N.add(F,L),J.add(N),this.platformLayers.push({mesh:N,speed:H})});let $=new r0(new H8(4.9*sZ,4.9*sZ),this.holoMaterial({vertexShader:c8,fragmentShader:nZ,uniforms:{uColor:{value:new R0(4573439)},uRadius:{value:0.92},uWidth:{value:0.012},uSegments:{value:120},uDuty:{value:0.55},uArcs:{value:0},uArcLen:{value:1},uOpacity:{value:1},uTicks:{value:0}}}));$.rotation.x=-Math.PI/2,$.position.y=fH+0.01,J.add($),this.floorHalo=$;let Z=new r0(new N7(0.7,0.85,1.3,64,1,!0),this.holoMaterial({vertexShader:c8,fragmentShader:AH,uniforms:{uTime:{value:0}},side:nJ}));Z.position.y=0.65,J.add(Z),this.scene.add(J)}ringMaterial(J,Q,$,Z={}){return this.holoMaterial({vertexShader:c8,fragmentShader:nZ,uniforms:{uColor:{value:new R0(J)},uRadius:{value:Q},uWidth:{value:$},uSegments:{value:Z.segments??0},uDuty:{value:Z.duty??1},uArcs:{value:Z.arcs??0},uArcLen:{value:Z.arcLen??1},uOpacity:{value:Z.opacity??1},uTicks:{value:Z.ticks??0}}})}buildHud(){let J=new v(0,1.55,-1.3),Q=[{color:4169215,r:0.92,w:0.004,speed:0.12,extra:{opacity:0.9,ticks:120}},{color:6281471,r:0.86,w:0.007,speed:-0.32,extra:{arcs:3,arcLen:0.2,opacity:1.2}},{color:8084735,r:0.97,w:0.004,speed:0.22,extra:{segments:90,duty:0.5,opacity:0.9}},{color:6281471,r:0.78,w:0.003,speed:-0.08,extra:{segments:36,duty:0.7,opacity:0.6}},{color:10479871,r:0.995,w:0.006,speed:0.45,extra:{arcs:2,arcLen:0.06,opacity:1.4}},{color:3112447,r:0.7,w:0.0025,speed:0.18,extra:{ticks:72,opacity:0.55}},{color:8084735,r:0.9,w:0.005,speed:-0.55,extra:{arcs:4,arcLen:0.08,opacity:1}}];for(let W of Q){let K=new r0(new H8(3.4,3.4),this.ringMaterial(W.color,W.r,W.w,W.extra));K.position.copy(J),K.renderOrder=-2,this.scene.add(K),this.rings.push({mesh:K,speed:W.speed})}let $=new L0(3.9,3.05),Z=new r0(new H8($.x,$.y),this.holoMaterial({vertexShader:c8,fragmentShader:CH,uniforms:{uSize:{value:$},uTime:{value:0}}}));Z.position.set(0,1.42,-1.6),Z.renderOrder=-3,this.scene.add(Z),this.scanDiscMat=this.holoMaterial({vertexShader:c8,fragmentShader:TH,uniforms:{uAlpha:{value:1}}}),this.scanDisc=new r0(new H8(2.3,2.3),this.scanDiscMat),this.scanDisc.rotation.x=-Math.PI/2,this.scanDisc.renderOrder=6,this.scanDisc.visible=!1,this.scene.add(this.scanDisc)}buildAmbientParticles(){let Q=new Float32Array(2080);for(let K=0;K<520;K++)Q[K*4]=0.9+Math.random()*1.9,Q[K*4+1]=Math.random()*Math.PI*2,Q[K*4+2]=Math.random()*3.8,Q[K*4+3]=Math.random();let $=new EJ;$.setAttribute("position",new OJ(new Float32Array(1560),3)),$.setAttribute("aSeed",new OJ(Q,4));let Z={value:this.renderer.getPixelRatio()};this.pointsUniforms.push(Z);let W=new w9($,this.holoMaterial({vertexShader:IH,fragmentShader:cZ,uniforms:{uTime:{value:0},uPixelRatio:Z}}));W.frustumCulled=!1,W.renderOrder=7,this.scene.add(W)}async loadHead(J){let Q=await new fZ().loadAsync(J);if(this.disposed)return;let $;if(Q.scene.traverse((k)=>{if(!$&&k.isMesh)$=k}),!$)throw new Error("Head model contains no mesh");let Z=$.geometry.clone();Z.deleteAttribute("uv"),Z.deleteAttribute("normal");let W=gX(Z,0.0001);Z.dispose();let K=W.attributes.position;for(let k=0;k<K.count;k++){let C=K.getY(k),w=l8.smoothstep(-C,0.9,2.3);if(K.setX(k,K.getX(k)*0.95*(1-0.52*w)),K.setZ(k,K.getZ(k)*(1-0.18*w)),C<D7)K.setY(k,D7+(C-D7)*0.8)}W.computeVertexNormals(),W.computeBoundingBox(),this.stats.vertices=K.count,this.stats.triangles=(W.index?W.index.count:K.count)/3,W.boundingBox.getSize(this.stats.box),this.headUniforms={uTime:{value:0},uScanY:{value:3},uScanAlpha:{value:1},uClipY:{value:oN},uIntro:{value:0},uEyeL:{value:yH},uEyeR:{value:hH}};let X=this.headUniforms,H=new r0(W,new J8({colorWrite:!1,polygonOffset:!0,polygonOffsetFactor:1,polygonOffsetUnits:1}));H.renderOrder=1;let Y=new r0(W,this.holoMaterial({vertexShader:uZ,fragmentShader:BH,uniforms:X}));Y.renderOrder=2;let U=new r0(W,this.holoMaterial({vertexShader:uZ,fragmentShader:zH,uniforms:X,wireframe:!0}));U.renderOrder=3;let G=new dZ(new r0(W)).build(),E=9000,N=new Float32Array(E*3),F=new Float32Array(E),L=new v;for(let k=0;k<E;k++)G.sample(L),N.set([L.x,L.y,L.z],k*3),F[k]=Math.random();let V=new EJ;V.setAttribute("position",new OJ(N,3)),V.setAttribute("aRandom",new OJ(F,1));let q={value:this.renderer.getPixelRatio()};this.pointsUniforms.push(q);let O=new w9(V,this.holoMaterial({vertexShader:_H,fragmentShader:cZ,uniforms:{...X,uPixelRatio:q}}));O.renderOrder=4,O.frustumCulled=!1;let z=this.makeGlowTexture();for(let k of[yH,hH]){let C=new UQ(new i7({map:z,color:10217727,blending:x8,depthWrite:!1,transparent:!0}));C.position.set(k.x,k.y,k.z+0.12),C.scale.setScalar(0.42),C.renderOrder=5,C.name="eye-glint",this.headGroup.add(C)}let _=new mJ;_.add(H,Y,U,O),this.headGroup.add(_),this.headGroup.scale.setScalar(q6),this.headGroup.position.set(0.04,pH-D7*q6,0),this.scanDisc.visible=!0,this.applyTheme()}makeGlowTexture(){let J=document.createElement("canvas");J.width=J.height=64;let Q=J.getContext("2d"),$=Q.createRadialGradient(32,32,0,32,32,32);$.addColorStop(0,"rgba(255,255,255,1)"),$.addColorStop(0.25,"rgba(140,220,255,0.65)"),$.addColorStop(1,"rgba(0,80,255,0)"),Q.fillStyle=$,Q.fillRect(0,0,64,64);let Z=new RQ(J);return Z.colorSpace=M8,Z}tick=(J)=>{if(this.timer.update(J),!this.active||!this.visible)return;let Q=Math.min(this.timer.getDelta(),0.1)*(this.reducedMotion?0.35:1);this.elapsed+=Q;let $=this.elapsed;this.frame++;for(let Z of this.timeUniforms)Z.value=$;if(this.headUniforms.uIntro){this.intro=Math.min(1,this.intro+Q/2.4),this.headUniforms.uIntro.value=this.intro,this.headGroup.rotation.y=Math.sin($*0.42)*0.52,this.headGroup.rotation.x=Math.sin($*0.31)*0.035;let Z=4.2,W=$%Z/Z,K=Math.min(W/0.82,1),X=K<0.5?2*K*K:1-Math.pow(-2*K+2,2)/2,H=l8.lerp(iN-0.35,D7-0.15,X),Y=W<0.06?W/0.06:W>0.82?Math.max(0,1-(W-0.82)/0.12):1;this.headUniforms.uScanY.value=H,this.headUniforms.uScanAlpha.value=this.scanning?Y:0,this.scanDisc.visible=this.scanning,this.scanDisc.position.set(this.headGroup.position.x,this.headGroup.position.y+H*q6,0.15),this.scanDisc.scale.setScalar(H<0.3?0.8:1),this.scanDiscMat.uniforms.uAlpha.value=Y*0.45;let U=0.36+Math.sin($*3.2)*0.06;this.headGroup.children.forEach((G)=>{if(G.name==="eye-glint")G.scale.setScalar(U*this.intro)})}for(let Z of this.rings)Z.mesh.rotation.z+=Z.speed*Q;for(let Z of this.platformLayers)Z.mesh.rotation.y+=Z.speed*Q;if(this.floorHalo)this.floorHalo.rotation.z+=0.05*Q;this.composer.render()};debug(){let J=this.renderer.getContext();return{frame:this.frame,webgl2:typeof WebGL2RenderingContext!=="undefined"&&J instanceof WebGL2RenderingContext,modelLoaded:this.stats.vertices>0,vertices:this.stats.vertices,triangles:this.stats.triangles,boundingBox:{x:+this.stats.box.x.toFixed(2),y:+this.stats.box.y.toFixed(2),z:+this.stats.box.z.toFixed(2)},headRotationY:+this.headGroup.rotation.y.toFixed(4),scanY:+(this.headUniforms.uScanY?.value??0).toFixed(4),ringAngles:this.rings.map((Q)=>+Q.mesh.rotation.z.toFixed(4)),platformAngles:this.platformLayers.map((Q)=>+(Q.mesh.rotation.y||Q.mesh.rotation.z).toFixed(4))}}}export{rN as HoloScene};
