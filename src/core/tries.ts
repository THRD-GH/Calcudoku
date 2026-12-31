import type { Level, Size } from './types.ts';

/** How many puzzles each belt has on each board. */
export const POOL_SIZE = 60;

/**
 * Which try of the generator each puzzle is, in base 36: the first entry is
 * number 1. Written by tools/fill-tries.ts, never by hand.
 */
export const TRIES: Record<Size, Record<Level, string>> = {
  4: {
    1: 'w,1,18,f,4,z,1,4,1f,1,3,k,1,i,b,1e,0,2,b,t,e,e,o,2g,y,4,0,w,1,g,14,1c,3,4,p,1n,5,12,2,4,w,1,4,c,g,e,b,1,1m,d,0,2,f,m,1u,3,1h,3,l,l',
    2: 'm,3k,2l,3e,4l,y,0,7z,v,5g,4q,m,8e,1n,3a,4d,5w,2j,d,4q,9e,i,71,1i,5b,cy,2p,g,5p,c,9t,35,6e,14,27,9,3b,1w,3w,86,2r,x,6g,8l,1y,4q,9g,75,ia,i,c0,7b,v,2h,77,30,35,4h,f,9',
    3: 'jk,e6,8c,7x,8o,ad,4g,6z,6u,qi,6m,aa,3h,bg,65,5x,3r,lo,4z,131,3j,23,8c,1b,mm,m6,5n,dt,7u,1o,ez,1t,5o,m7,9x,z,nc,72,3e,51,1t,eo,6e,5r,13b,5z,3m,7h,8e,9n,4,9z,4,7y,68,g1,4d,23,bl,8i',
    4: '2gu,1i4,k9,7by,sy,16k,5u6,51,ea,5u,2rj,1bl,u4,25,2hn,2rx,z8,mf,m0,s9,iz,11h,2bl,1hh,rg,k3,me,2o,1o,s,t1,15c,2o4,8l,j,14q,it,17t,19g,2ym,3p,5v,10,bi,38,ec,h7,3d,h5,1ow,cd,1kh,1d2,1uk,1b,2cy,2x,1jw,oc,q0',
    5: 'the,dwq,1en,4zn,2rw,azz,kb6,95a,nql,3vz,r2,eaz,2n4,37u,6hk,u78,b87,3ky,zdd,10bq,sig,3di,fqh,r1b,3ne,cge,1dq,efg,2xy,c1v,434,1ein,307,3ce,asd,iab,2q4,36x,s61,8wp,1357,bnl,4be,aul,q8w,551,fql,kd6,t3q,ert,lf,504,nue,2ft,thu,6n6,j2g,y3y,l1q,561',
    6: '1o9,6bf,v,vd,8uu,jxa,492,qv,36q,3dh,5u0,97f,1be,3cp,75n,17w,c30,4w7,cnw,59c,4zt,350,9w9,28b,4cd,2k5,2g9,7q8,4eb,3dk,389,c9,64n,154,8yr,b63,2ud,1aj,2gx,d9g,1cu,5b0,ul,bkl,7m2,gt,9p0,898,25d,2ye,2dy,3yd,dsg,2fk,ab1,1uf,d61,408,6jv,3zw',
  },
  5: {
    1: 'w,a,e,2,f,i,7,j,15,o,c,10,5,v,2,d,d,2,t,4,b,j,7,e,9,c,11,l,1,r,7,7,5,b,3,e,0,4,4,0,18,h,5,0,4,a,2,c,3,1,3,m,0,o,2,2,2,2,1,5',
    2: '2v,3b,2f,28,38,9,7,0,21,3s,a,0,t,2n,3h,2s,1v,0,1i,30,g,69,9,r,4,10,2,22,2r,3k,1i,23,l,o,18,5n,4,2,y,3n,k,0,2t,5b,3r,2g,39,7m,w,1k,7,1n,3q,10,e,f,6,2p,3n,4v',
    3: '11,an,7,a8,7l,81,33,2j,c0,5e,8h,97,63,5,7f,1s,1i,y,22,1,4z,5,2n,4r,7n,2n,bh,9w,d,2n,3u,21,4k,5d,v,20,3x,3m,e,2,3g,d4,0,6,10,9l,56,e,g,1e,4n,ex,2,1f,b0,3a,2c,3z,1o,dp',
    4: 'me,ju,m6,bh,2,1ge,an,av,1u,u,4v,36,1fg,wx,5p,fj,th,4b,e7,bh,c3,1c8,20,1ea,33,ba,aw,5b,i4,co,8t,11r,13j,p4,5,15,og,7f,by,40,om,d4,b,vi,iu,kk,6y,qu,8i,7n,ga,5p,86,29,6m,6m,n,7h,6r,st',
    5: '8rp,8o2,a6,2dp,a2,41,558,1k1,46e,2q8,iy,413,58b,41s,jv,d2,cx,815,go0,442,4db,76u,l3,za,vy,7zr,206,1sp,5vy,12s,40i,8g,9mn,20o,3fp,12f,5au,31r,2mv,25o,gd,4lb,yt,7sw,1kh,37,4wz,1y2,ev,1zm,5z3,n6,21i,iw,s,256,67f,c9,27r,6i',
    6: '3aw,13a,14m,5f,1vy,2n7,3gq,1fe,3eq,11l,1km,v3,d6,50m,s4,1x0,16u,2o9,6i,8e,56z,21,ff,39,cn,bm,43j,df,7e8,qu,q2,2u5,414,7x,15j,5yn,2e0,7ux,1xd,1d6,6t,16p,du,du,1vf,c9v,4c,3z,43y,1me,ex,472,4av,2nw,2ja,15r,258,ut,1df,fs',
  },
  6: {
    1: '1a,2,11,t,1u,1j,1,3,23,8,d,s,1a,f,u,l,3,b,21,7,b,4,7,1d,2e,c,2a,3i,c,16,11,7,28,1l,2a,1k,v,c,g,k,z,q,3d,22,x,6,f,y,4,r,2c,3q,4,0,12,k,1h,9,2,14',
    2: '1r,11,i,l,1,3q,z,2l,5g,e,9,2f,24,4,9,14,5,w,a,4f,15,27,j,5,9,4,4o,6,10,y,b,q,12,j,3k,1q,1v,2i,m,f,a,2f,2,2t,1,1,18,18,l,2m,2z,0,1v,27,r,5,p,5,1h,v',
    3: 'p,8,2a,a7,i,2b,1a,l,3g,1l,1h,l,3,19,21,q,1e,f,1b,3b,6,3k,v,0,q,2k,1u,3d,n,31,c,a,2c,8,5u,3w,36,d,1n,r,3h,k,2u,a,4y,8,2e,3t,9r,1e,2y,9,23,12,3r,4n,1r,1o,31,50',
    4: '51,3g,1z,40,1h,p,5,g,z,5e,42,2g,19,3,cg,9,q,1m,2y,c,42,58,a,20,4f,5,1s,2a,1a,18,s,2r,1l,22,54,1f,11,s,3p,t,2o,1g,5,3u,1x,6d,3g,q,1z,8q,f,k,n,63,9,i,78,20,x,4m',
    5: '27w,je,xk,kq,p2,9x,1y,fn,cj,7m,eg,1rd,40,gb,173,1ne,q,r0,p,4e,12t,fn,gm,24s,1c,8o,k7,9,6j,qt,2k,9t,4y,29o,20s,ei,1f,3h,4y,6i,bk,5j,3m,e,13u,ac,153,1at,1a8,tt,16,ac,3x,iv,uu,29,3x,mf,8f,5y',
    6: 'lj,iq,107,15h,s,21,lc,lc,2b,9w,b0,7c,3e,1k8,q3,1ce,dm,fm,10t,1u,cd,lc,2t,5j,1sv,hy,8e,3p,0,v,32,6y,1s,2c,3u,2ee,ah,sj,sp,5q,q1,35,e6,xa,4k,cl,8t,2q0,5k,bn,9m,x9,31,1kz,26,8j,96,15,i3,2b',
  },
  7: {
    1: '7,3a,2u,n,4,1l,p,1u,k,5,2h,k,c,11,16,9,2b,21,27,c,j,16,1,4,2,c,4,9,1e,19,t,11,r,4,2d,14,1,2d,10,i,s,2k,c,z,i,q,3u,1c,u,d,v,k,2o,1g,m,3h,3y,l,4n,31',
    2: '5,o,2,5f,1o,2r,j,2d,38,5f,1d,w,9y,h,r,10,1e,m,1w,p,l,a,28,1o,3o,3i,2q,9,x,22,2s,2,s,i,27,2,31,3a,k,a,25,2y,5,2u,1i,5,w,p,4m,17,1k,a,k,1w,1x,6,22,6r,16,4',
    3: 'k,0,o,v,u,1w,i,1h,6,46,1r,1d,8,b,1a,2h,1r,2i,1j,8,q,10,2b,5,9,31,b,s,1,49,12,n,15,3,0,1l,1e,k,4x,27,16,29,p,2i,16,42,1j,b,7,b,b,4,25,2k,76,i,13,1,50,7',
    4: '1n,9,32,2j,39,1o,e,27,7,1h,h,0,44,w,d,m,p,1d,3k,w,2r,2l,25,3v,8,x,3l,p,5,28,2c,p,b,1,f,2h,3g,0,2k,2n,2m,1i,3k,3,3j,4f,4t,1x,1,4s,1y,2q,b,h,2f,27,x,d,5q,8',
    5: '71,70,hf,7z,54,pg,ay,26,fs,ae,h1,o0,pn,ne,bf,18,2f,nc,dm,tb,py,g2,rv,s0,jf,dk,5y,o,bz,71,vk,7h,g8,eq,1cq,bz,2i,h0,4v,14o,ap,bo,2b,3v,at,45,1,mu,k7,6k,1ca,en,rx,er,ky,6s,cr,g8,2j,9m',
    6: '75,1a,yn,8u,dc,b1,9b,2h,22,7j,2l,1,gl,8k,1an,18,13r,dn,3l,4l,pp,3s,24,qo,a8,ql,1p,10,6u,3d,c6,be,8f,b3,er,qm,1q,134,rs,dn,90,h6,rd,cn,83,kn,ez,op,1bh,a5,m2,2j,ma,g2,te,17m,ru,6s,g0,1w',
  },
};
