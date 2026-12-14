#!/usr/bin/env python3
"""Static checks and deliberately small analytical model; not a runtime/game test.
Run from any directory: python verify_design.py. Standard library only.
"""
from pathlib import Path
from collections import Counter
from fractions import Fraction
import json
D=json.loads(Path(__file__).with_name('content.v2.json').read_text(encoding='utf-8'))
P={p['id']:p for p in D['plants']}
R=D['recipes']; G=D['genetics']; regions=D['regions']
assert len(P)==len(D['plants'])==30
assert Counter(p['generation'] for p in P.values())=={1:12,2:9,3:6,4:3}
assert len(D['families'])==9 and set(p['family'] for p in P.values())==set(D['families'])
assert len(R)==30 and Counter(r['kind'] for r in R)=={'main':18,'alternate':12}
assert len({r['id'] for r in R})==len({tuple(sorted(r['parents'])) for r in R})==30
assert {r['result'] for r in R if r['kind']=='main'}=={p['id'] for p in P.values() if p['generation']>1}
for p in P.values():
 assert p['firstGrowthSec']>0 and p['fruitCount']>0 and p['fruitPrice']>0
 assert (p['regrowthSec']>0)==(p['lifecycle']=='perennial')
 assert (p['seedBuyPrice'] is not None)==(p['generation']==1)==(p['sourceRegion'] is not None)
 if p['lifecycle']=='single' and p['generation']>1: assert p['fruitCount']>D['seeds']['fruitPerExtraction']
for r in R:
 assert r['result'] in P and len(r['parents']) in (2,3) and len(set(r['parents']))==len(r['parents'])
 assert all(x in P and P[x]['generation']<P[r['result']]['generation'] for x in r['parents'])
 assert max(P[x]['generation'] for x in r['parents'])+1==P[r['result']]['generation']
 assert r['minLabLevel']>=(4 if len(r['parents'])==3 else 1)
 assert r['cost']>0 and r['durationSec']>0
assert any(len(r['parents'])==3 and r['minLabLevel']==4 for r in R)
M=G['rarityMatrix']; assert len(M)==5 and all(len(row)==5 for row in M)
for i in range(5):
 for j in range(5):
  assert len(M[i][j])==5 and sum(M[i][j])==100 and min(M[i][j])>=0 and M[i][j]==M[j][i]
  # If an upper rank exists and is the pity target, conditioning preserves valid weights.
  upper=[w for k,w in enumerate(M[i][j]) if k>max(i,j)]
  if sum(upper)>0: assert G['guaranteeAt'][next(k for k in range(max(i,j)+1,5) if M[i][j][k]>0)]>0
assert abs(sum(G['hybridBaseWeights'])-100)<1e-8
assert sum(r['width']*r['height'] for r in regions)==40
for r in regions:
 assert len(r['unlockCosts'])==r['width']*r['height']-len(r['startOpen'])
 assert all(0<=i<r['width']*r['height'] for i in r['startOpen']) and len(set(r['startOpen']))==len(r['startOpen'])
 # verify a connected expansion can reach every bed from starter set
 reached=set(r['startOpen'])
 while True:
  new={i for i in range(r['width']*r['height']) if any(abs(i%r['width']-j%r['width'])+abs(i//r['width']-j//r['width'])==1 for j in reached)}|reached
  if new==reached:break
  reached=new
 assert len(reached)==r['width']*r['height']
# Reachability of story by species dependencies. Treat money, slots, time as available.
def reachable(rs,lab):
 seen={p['id'] for p in P.values() if p['sourceRegion'] in rs}
 while True:
  nxt=seen|{r['result'] for r in R if r['minLabLevel']<=lab and set(r['parents'])<=seen}
  if nxt==seen:return seen
  seen=nxt
s1=reachable({'twilight'},2); s2=reachable({'twilight','valley'},3); s3=reachable({'twilight','valley','moonwood'},5)
assert len([x for x in s1 if P[x]['generation']==1])>=regions[1]['gate']['naturalMatured']
assert len([x for x in s1 if P[x]['generation']>1])>=regions[1]['gate']['hybridMatured']
assert len(s2)>=regions[2]['gate']['totalMatured'] and any(P[x]['generation']==3 for x in s2)
assert len([x for x in s2 if P[x]['sourceRegion']=='valley'])>=regions[2]['gate']['valleyNaturalMatured']
assert s3==set(P)
assert set(D['prototypeSpecies'])==reachable({'twilight'},3)
leaves=sum(D['knowledge']['firstSpecies'][p['generation']-1] for p in P.values())
rarity_leaves=len(P)*sum(D['knowledge']['firstRarity'])
knowledge_cost=len(D['knowledge']['branches'])*sum(D['knowledge']['branchCosts'])
assert (leaves,rarity_leaves,knowledge_cost)==(315,660,380)
print('PASS: static design invariants (catalog, recipes, rarity weights, reachable species gates, beds, knowledge).')
print(f'Accessible species with available lab levels: twilight L2={len(s1)}, twilight+valley L3={len(s2)}, all L5={len(s3)}.')
print('Note: reachability excludes economy, timing, storage and live-parent availability; it is not a playthrough.')
print(f'Knowledge: {leaves} species + {rarity_leaves} rarity, total {leaves+rarity_leaves}; full tree {knowledge_cost}.')
print('\nBASE PRODUCTION, ordinary L1, ideal immediate service, no bonuses (coins/min):')
def rate(p):
 value=p['fruitCount']*p['fruitPrice']; cycle=p['regrowthSec'] or p['firstGrowthSec']
 if not p['regrowthSec']:
  if p['seedBuyPrice'] is not None:value-=p['seedBuyPrice']
  else:value-=D['seeds']['fruitPerExtraction']*p['fruitPrice']
 return Fraction(value*60,cycle)
for p in P.values():print(f"{p['id']:22} {float(rate(p)):6.2f}")
# A toy manual path. Each visit batches ready harvests and sells, buys a fifth bed,
# restores lab, starts and claims guided hybrid. No helper, random bonus, order, auras,
# nursery, knowledge, travel, navigation costs or full game state.
def first_hybrid(interval):
 cash=D['starter']['coins']-P['sunflower']['seedBuyPrice']; plots=[['radish',15],['radish',15],['strawberry',30],['sunflower',40]]
 lab=False;job=None;claimed=None;hybrid_due=None;sold=False; actions=4; grouped=3
 for t in range(interval,3601,interval):
  collected=0
  for plot in plots:
   if plot[0] in ('radish','strawberry') and plot[1]<=t:
    plant=P[plot[0]];collected+=plant['fruitCount']*plant['fruitPrice'];actions+=1
    if plot[0]=='radish':plot[:]=[None,None]
    else:plot[1]=t+plant['regrowthSec']
  if collected:cash+=collected;sold=True;actions+=1;grouped+=2 # one batch harvest + one sale
  if len(plots)==4 and sold and cash>=60:
   cash-=60;plots.append([None,None]);actions+=1;grouped+=1
  if not lab and sold and t>=30 and cash>=120:
   cash-=120;lab=True;actions+=1;grouped+=1
  if lab and job is None and t>=40 and cash>=45:
   cash-=45;job=t+20;actions+=1;grouped+=1
  if job is not None and t>=job and claimed is None:claimed=t;actions+=1;grouped+=1
  if claimed is not None and hybrid_due is None:
   empty=next((x for x in plots if x[0] is None),None)
   if empty is not None:
    empty[:]=['solar_strawberry',t+120];hybrid_due=t+120;actions+=1;grouped+=1
  if hybrid_due is not None and t>=hybrid_due:return claimed,hybrid_due,t,actions,grouped,cash
  # Buy and plant radish in each empty bed, except one reserved after a hybrid seed is ready.
  replanted=False
  for plot in plots:
   if plot[0] is None and cash>=6:
    cash-=6;plot[:]=['radish',t+15];actions+=1;replanted=True # combined buy/plant
  if replanted:grouped+=1 # hypothetical combined batch purchase+plant
 raise RuntimeError('no first hybrid within 1h')
print('\nTOY FIRST-HYBRID ROUTE (seconds; operations exclude UI navigation; grouped assumes one action per batch):')
for interval in (15,30,45,60):
 seed,grown,seen,actions,grouped,cash=first_hybrid(interval)
 print(f'visit={interval}s, claim={seed}s, mature={grown}s, next visit={seen}s, individual operations={actions}, hypothetical batch operations={grouped}, remaining={cash} coins')
# Stress bounds: not a full-path simulation. Early money could be much easier with automation.
first_region=sum(regions[0]['unlockCosts'][:4])+D['lab']['levelCosts'][1]+D['lab']['levelCosts'][2]+45+60+60+regions[1]['gate']['cost']
assert first_region==1640
print(f'\nDirect first region gate costs = {first_region} coins (excludes seeds/other upgrades).')
print(f'8 mature ordinary strawberry beds = {float(rate(P["strawberry"])*8):.1f} coins/min theoretical; gate-only equivalent = {first_region/float(rate(P["strawberry"])*8):.1f} min.')
for lv in [2,3,4,5]:
 n=D['nursery']; fruits=min(n['fruitCapacity'][lv],(n['offlineHours'][lv]*3600//(P['strawberry']['regrowthSec']*n['cycleMultiplier']))*2*n['productionBeds'][lv]);print(f'Nursery L{lv} max mature strawberry output: {fruits} fruits = {fruits*6} coin gross value')
print('\nOPEN: full economy simulation, balance of auras and all genetics, NPC order exploits, offline strategy, actual UX, device performance and platform compliance.')
