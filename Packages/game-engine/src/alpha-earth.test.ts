import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CARD_REGISTRY, createCreature, createSupport } from "./cards";
import { ALPHA_EARTH } from "./alphaEarth";
import { ALPHA_WIND } from "./alphaWind";
import { ALPHA_FIRE } from "./alphaFire";
import { ALPHA_WATER } from "./alphaWater";
import { registerAlphaCards } from "./registerAlpha";
import { createGame, playCard, passAction } from "./engine";
import type { GameState, EffectTargets, PlayerId } from "./types";
beforeEach(registerAlphaCards);
afterEach(()=>{for(const id of Object.keys({...ALPHA_FIRE,...ALPHA_WATER,...ALPHA_WIND,...ALPHA_EARTH})) delete CARD_REGISTRY[id];});
function setup(){const g=createGame();const resources=(playerId:PlayerId)=>({playerId,hand:[],discard:[],deck:[{id:playerId+'-draw',cardId:'ember-knight',owner:playerId}]});g.resolutionResources={player1:resources('player1'),player2:resources('player2')};return g;}
function creature(g:GameState,m:number,id:string,card='ember-knight'){g.modules[m].creatures.push({...createCreature(card,id,g.modules[m].owner),revealed:true});}
function support(g:GameState,m:number,id:string,card:string){g.modules[m].supports!.push({...createSupport(card,id,'player1'),revealed:true});}
function play(g:GameState,card:string,targets:EffectTargets={}){return passAction(passAction(playCard(g,'player1',0,card,'played',targets),'player2'),'player1');}
function end(g:GameState){return passAction(passAction(passAction(g,'player1'),'player2'),'player1');}
describe('Alpha Earth',()=>{
 it('registers all 48 Alpha cards',()=>{const all={...ALPHA_FIRE,...ALPHA_WATER,...ALPHA_WIND,...ALPHA_EARTH};expect(Object.keys(all)).toHaveLength(48);expect(Object.values(all).filter(c=>c.legendary)).toHaveLength(8);for(const c of Object.values(all))expect(CARD_REGISTRY[c.id]).toEqual(c);});
 it('Custodian protects before normal reduction',()=>{let g=setup();creature(g,0,'ally');g=playCard(g,'player1',0,'FAL-E01','custodian');g=playCard(g,'player2',0,'FAL-F06','burn',{targetCreatureId:'ally'});g=passAction(g,'player1');expect(g.modules[0].creatures[0].currentScore).toBe(5);expect(g.modules[0].protectedFromReduction).toBe(true);});
 it('Artificer buffs a friendly creature',()=>{const g=setup();creature(g,0,'ally');expect(play(g,'FAL-E02',{targetCreatureId:'ally'}).modules[0].creatures[0].currentScore).toBe(7);});
 it('Golem resists enemy movement',()=>{const g=setup();creature(g,3,'golem','FAL-E03');expect(play(g,'FAL-A06',{targetCreatureId:'golem',destinationModuleId:4}).modules[3].creatures[0].id).toBe('golem');});
 it('Effigy grows at turn end',()=>{expect(play(setup(),'FAL-E04').modules[0].creatures[0].currentScore).toBe(4);});
 it('Colossus removes enemy support',()=>{const g=setup();g.modules[3].supports!.push({...createSupport('FAL-E09','enemy-support','player2'),revealed:true});expect(play(g,'FAL-E05',{targetSupportId:'enemy-support'}).modules[3].supports).toHaveLength(0);});
 it('Transmute increases score by three',()=>{const g=setup();creature(g,0,'ally');expect(play(g,'FAL-E06',{targetCreatureId:'ally'}).modules[0].creatures[0].currentScore).toBe(8);});
 it('Bury locks through the following turn',()=>{expect(play(setup(),'FAL-E07',{targetModuleId:4}).modules[4].lockedThroughTurn).toBe(2);});
 it('Petrification locks the prevented spell module',()=>{let g=setup();g=playCard(g,'player1',4,'tidal-insight','spell');g=playCard(g,'player2',3,'FAL-E08','counter',{targetSpellId:'spell',targetModuleId:5});g=passAction(g,'player1');expect(g.modules[4].lockedThroughTurn).toBe('round');expect(g.modules[5].lockedThroughTurn).toBeUndefined();});
 it('Petrification does not lock on failure',()=>{expect(play(setup(),'FAL-E08',{targetSpellId:'missing'}).modules.every(m=>m.lockedThroughTurn===undefined)).toBe(true);});
 it('Foundry protects owner-relative lane',()=>{let g=setup();creature(g,0,'ally');support(g,3,'foundry','FAL-E09');g=passAction(g,'player1');g=playCard(g,'player2',0,'FAL-F06','burn',{targetCreatureId:'ally'});g=passAction(g,'player1');expect(g.modules[0].creatures[0].currentScore).toBe(5);});
 it('Golden Equation rewards friendly prevention',()=>{let g=setup();creature(g,0,'ally');support(g,3,'equation','FAL-E10');g=playCard(g,'player1',0,'tidal-insight','spell');g=playCard(g,'player2',3,'FAL-W07','counter',{targetSpellId:'spell'});g=passAction(g,'player1');expect(g.modules[0].creatures[0].currentScore).toBe(7);});
 it('Aurek locks its own module regardless of selected target',()=>{const r=play(setup(),'FAL-E11',{targetModuleId:4});expect(r.modules[0].lockedThroughTurn).toBe('round');expect(r.modules[4].lockedThroughTurn).toBeUndefined();});
 it('Aurek rejects friendly score increases',()=>{const g=setup();creature(g,0,'aurek','FAL-E11');expect(play(g,'FAL-E06',{targetCreatureId:'aurek'}).modules[0].creatures[0].currentScore).toBe(8);});
 it('Crucible buffs its lane at turn end',()=>{const g=setup();creature(g,0,'ally');support(g,3,'crucible','FAL-E12');expect(end(g).modules[0].creatures[0].currentScore).toBe(8);});
 it('Crucible penalizes spell play and then buffs at turn end',()=>{const g=setup();creature(g,0,'ally');support(g,3,'crucible','FAL-E12');expect(play(g,'tidal-insight').modules[0].creatures[0].currentScore).toBe(6);});
 it('Crucible blocks friendly movement',()=>{const g=setup();creature(g,0,'ally');support(g,3,'crucible','FAL-E12');const r=play(g,'FAL-A01',{targetCreatureId:'ally',destinationModuleId:1});expect(r.modules[0].creatures.find(c=>c.id==='ally')?.currentScore).toBe(8);expect(r.modules[1].creatures).toHaveLength(0);});
});
