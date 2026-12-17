"""본선 최종 기획서의 계산값을 원본에서 다시 구한다.
사용: python3 verify_plan.py <collect.py로 받은 원본 폴더>
점포 수는 프랜차이즈를 포함합니다. 확산 후보의 "하한 없이"는 밤 매출 5천만 원 조건을 뺀 값입니다."""
import csv,io,sys,zipfile,math,itertools,statistics as st
from collections import defaultdict
from datetime import datetime,timedelta
from pathlib import Path
R=Path(sys.argv[1]); H,K="3110142","3120053"

def rows(name):
    b=(R/name).read_bytes()
    if name.endswith("zip"):
        z=zipfile.ZipFile(io.BytesIO(b)); b=z.read(z.namelist()[0])
    try: t=b.decode("utf-8-sig")
    except UnicodeDecodeError: t=b.decode("cp949")
    return csv.DictReader(io.StringIO(t))

amt=defaultdict(float);cnt=defaultdict(float);sto=defaultdict(float)
for y in (22,23,24,26):
    e="csv" if y==26 else "zip"
    for r in rows(f"sales{y}.{e}"):
        if r["서비스_업종_코드"].startswith("CS1000"):
            for i in ("전체",r["서비스_업종_코드_명"]):
                k=(r["상권_코드"],r["기준_년분기_코드"],i)
                amt[k]+=float(r["시간대_21~24_매출_금액"] or 0); cnt[k]+=float(r["시간대_건수~24_매출_건수"] or 0)
    for r in rows(f"store{y}.{e}"):
        if r["서비스_업종_코드"].startswith("CS1000"):
            for i in ("전체",r["서비스_업종_코드_명"]):
                sto[r["상권_코드"],r["기준_년분기_코드"],i]+=float(r.get("전체_점포_수") or r.get("유사_업종_점포_수") or 0)
area={r["상권_코드"]:r for r in rows("area.csv")}
A=[c for c,r in area.items() if r["상권_구분_코드"]=="A"]; D=[c for c,r in area.items() if r["상권_구분_코드"]=="D"]
Q=lambda y:[f"{y}{q}" for q in (1,2,3,4)]
S=lambda d,c,qs,i="전체":sum(d[c,q,i] for q in qs)

print("[밤 매출] 2023→2024")
for n,g in (("화양",[H]),("건대입구역",[K]),("광진 골목",[c for c in A if area[c]["자치구_코드_명"]=="광진구"]),("서울 골목",A)):
    a,b=(sum(S(amt,c,Q(y)) for c in g) for y in (2023,2024)); print(f"  {n} {a/1e8:.2f}→{b/1e8:.2f}억 {b/a-1:+.1%}")
for i in ("전체","한식음식점","호프-간이주점"):
    f=lambda d:S(d,H,Q(2024),i)/S(d,H,Q(2023),i)-1
    print(f"  화양 {i}: 매출 {f(amt):+.1%} 점포 {f(sto):+.1%} 점포당 건수 {(1+f(cnt))/(1+f(sto))-1:+.1%}")
ch=[S(amt,c,Q(2024))/S(amt,c,Q(2023))-1 for c in A if S(amt,c,Q(2023))>0 and S(sto,c,Q(2023))/4>=30 and S(sto,c,Q(2024))/4>=30]
h=S(amt,H,Q(2024))/S(amt,H,Q(2023))-1
print(f"  점포 30곳 이상 {len(ch)}곳, 더 줄어든 곳 {sum(x<h for x in ch)}, 중앙값 {st.median(ch):+.1%}")
print("  화양 분기별 억:",[round(amt[H,q,'전체']/1e8,2) for y in (2022,2023,2024,2025) for q in Q(y)]+[round(amt[H,q,'전체']/1e8,2) for q in ('20261','20262')])
g=lambda d,c,q:d[c,q,"전체"]
for lab,both in (("2026만 30+",0),("양쪽 30+",1)):
    x=[g(amt,c,"20262")/g(amt,c,"20222")-1 for c in A if g(amt,c,"20222")>0 and g(sto,c,"20262")>=30 and (not both or g(sto,c,"20222")>=30)]
    hh=g(amt,H,"20262")/g(amt,H,"20222")-1; print(f"  4년 {hh:+.1%} {lab}: {len(x)}곳 중 더 줄어든 곳 {sum(v<hh for v in x)}")
print("  26Q2 건대/화양",g(amt,K,"20262")/1e8,g(amt,K,"20262")/g(amt,H,"20262"))

P0,P1=["20223","20224","20231","20232"],["20253","20254","20261","20262"]
print("[하룻밤]")
for n,c in (("화양",H),("건대",K)):
    for i in ("전체","한식음식점"):
        for p in (P0,P1): print(f"  {n} {i} {p[0]}~: 결제 {S(cnt,c,p,i)/365:.1f} 점포 {S(sto,c,p,i)/4:.1f} 점포당 {S(cnt,c,p,i)/365/(S(sto,c,p,i)/4):.2f} 건당 {S(amt,c,p,i)/S(cnt,c,p,i):,.0f}")

print("[본전] 기본 21,400/(1-.407)=",round(21400/.593))
for n,l,v in (("기본",21400,0),("주휴 20%+부가세 1/11+카드 0.5%",21400*1.2,1/11+.005),("야간 50%+주휴+부가세+카드",21400*1.7,1/11+.005)): print("  ",n,round(l/(1-.407-v)))

xy={c:(float(area[c]["엑스좌표_값"]),float(area[c]["와이좌표_값"])) for c in A+D}
def cand(m=30,drop=.2,rad=800,floor=.5e8):
    return [c for c in A if g(amt,c,"20222")>max(0,floor-1) and g(amt,c,"20262")>0 and min(g(sto,c,"20222"),g(sto,c,"20262"))>=m and g(sto,c,"20262")>=g(sto,c,"20222") and g(amt,c,"20262")/g(amt,c,"20222")-1<=-drop and min(math.dist(xy[c],xy[d]) for d in D)<=rad]
b=cand(); print("[확산 후보]",len(b),"하한 없이",len(cand(floor=0)),"구",len({area[c]["자치구_코드_명"] for c in b}),"화양 포함",H in b)
print("  하나씩:",{n:len(cand(**k)) for n,k in {"점포20":dict(m=20),"점포50":dict(m=50),"감소10":dict(drop=.1),"감소30":dict(drop=.3),"500m":dict(rad=500),"1200m":dict(rad=1200)}.items()})

print("[달력]")
s=defaultdict(dict)
for r in rows("sub.csv"):
    if r["지하철_승객_수"]: s[r["행정동_ID"]][datetime.strptime(r["기준_날짜"],"%Y%m%d").date()]=sum(float(r[f"지하철_승객_수_{x}시"] or 0) for x in (21,22,23))
def ev(x):
    o=[]
    for e in sorted(d for d in x if d.weekday()==6):
        w={d:x[d] for j in range(56) if (d:=e-timedelta(j)) in x}; nx=[e+timedelta(k+1) for k in range(7)]
        if len(w)<54 or any(d not in x for d in nx): continue
        m=st.mean(w.values()); wm=st.mean(x[d] for d in nx)
        o+=[(k,st.mean(v for d,v in w.items() if d.weekday()==k)/m>=1.1,x[nx[k]]/wm>=1.1) for k in range(7)]
    return o
hit=lambda l:(sum(e[2] for e in l),len(l))
E=ev(s["11050530"]); print("  화양 규칙",hit([e for e in E if e[1]]),"요일",{e[0] for e in E if e[1]},"금토",hit([e for e in E if e[0] in(4,5)]))
T=defaultdict(list);win=0;n=0;sh=[]
for d,x in s.items():
    if d=="11050530" or st.mean(x.values())<1000: continue
    e=ev(x); r=[z for z in e if z[1]]; f=[z for z in e if z[0] in(4,5)]
    if len(r)<10: continue
    n+=1; T["규칙"]+=r;T["금토"]+=f;T["금토 아님"]+=[z for z in r if z[0] not in(4,5)]; a,b_=hit(r),hit(f); win+=a[0]/a[1]>b_[0]/b_[1]; sh.append(sum(z[0] not in(4,5) for z in r)/len(r))
print("  동",n,{k:(hit(v),round(hit(v)[0]/len(v),3)) for k,v in T.items()},"규칙 우세",win,"비금토 중앙값",round(st.median(sh),2))

print("[규칙 전수]")
def size(c,sl):
    c=sorted(c); return max([k for k in range(2,len(c)+1) if c[k-1]<=k-sl],default=0)
def settle(c):
    while True:
        n=[x for x in c if x<=len(c)]
        if len(n)==len(c): return n
        c=n
from functools import lru_cache
tot=8**6;bad=0;ok={0:0,1:0};one={0:[0,0],1:[0,0]};re1=[0,0];two=[0,0,0,0]
for c in itertools.combinations_with_replacement(range(1,9),6):
    m=720
    for v in set(c): m//=math.factorial(c.count(v))
    brute=max([len(z) for k in range(2,7) for z in itertools.combinations(c,k) if all(x<=k-1 for x in z)],default=0)
    bad+=m*(brute!=size(c,1))
    for sl in (0,1):
        k=size(c,sl)
        if not k: continue
        ok[sl]+=m; mem=list(c[:k])
        for i in range(k):
            r=mem[:i]+mem[i+1:]; one[sl][1]+=m; one[sl][0]+=m*(len(settle(r))==len(r))
            if sl: re1[1]+=m; re1[0]+=m*(size(r,1)==len(r))
        if sl:
            for i in itertools.combinations(range(k),2):
                r=[x for j,x in enumerate(mem) if j not in i]
                if len(r)<2: two[3]+=m; continue
                f=len(settle(r)); two[0 if f==len(r) else 1 if f>=2 else 2]+=m
print("  불일치",bad,"성사",{k:f"{v/tot:.1%}" for k,v in ok.items()},"한 곳 철회 유지",{k:f"{a/b:.1%}" for k,(a,b) in one.items()},"여유 재적용",re1,f"{re1[0]/re1[1]:.1%}")
t=sum(two[:3]);print("  두 곳 철회(남은 2곳 이상)",[f"{x/t:.1%}" for x in two[:3]],two)
B=lambda n,k:sum(math.comb(n,i) for i in range(k,n+1))/2**n
print("[우연]",{f"{k}/{n}":f"{B(n,k):.2%}" for n,k in((20,10),(8,7),(7,7),(6,6),(5,5),(4,4),(12,10),(12,9))})
print("[검정력 8대8] 변동30%",f"{(1.959964+.841621)*.3*math.sqrt(2/8):.0%}")
