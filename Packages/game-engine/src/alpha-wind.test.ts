import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CARD_REGISTRY, createCreature, createSupport } from "./cards";
import { ALPHA_WIND } from "./alphaWind";
import { ALPHA_FIRE } from "./alphaFire";
import { ALPHA_WATER } from "./alphaWater";
import { registerAlphaCards } from "./registerAlpha";
import { createGame, playCard, passAction } from "./engine";
import type { GameState, EffectTargets, PlayerId } from "./types";
beforeEach(registerAlphaCards);
afterEach(()=>{for(const id of Object.keys({...ALPHA_FIRE,...ALPHA_WATER,...ALPHA_WIND})) delete CARD_REGISTRY[id];});
function setup(){const g=createGame();const resources=(playerId:PlayerId)=>({playerId,hand:[],discard:[],deck:[{id:playerId+'-draw',cardId:'ember-knight',owner:playerId}]});g.resolutionResources={player1:resources('player1'),player2:resources('player2')};return g;}
function creature(g:GameState,m:number,id:string,card='ember-knight'){g.modules[m].creatures.push({...createCreature(card,id,g.modules[m].owner),revealed:true});}
function support(g:GameState,m:number,id:string,card:string){g.modules[m].supports!.push({...createSupport(card,id,'player1'),revealed:true});}
function play(g:GameState,card:string,targets:EffectTargets={}){return passAction(passAction(playCard(g,'player1',0,card,'played',targets),'player2'),'player1');}
function end(g:GameState){return passAction(passAction(passAction(g,'player1'),'player2'),'player1');}
describe('Alpha Wind',()=>{
 it('registers twelve Wind cards alongside Fire and Water',()=>{expect(Object.keys(ALPHA_WIND)).toHaveLength(12);expect(Object.values(ALPHA_WIND).filter(c=>c.legendary)).toHaveLength(2);for(const c of Object.values({...ALPHA_FIRE,...ALPHA_WATER,...ALPHA_WIND}))expect(CARD_REGISTRY[c.id]).toEqual(c);});
 it('Pilgrim moves Unmoored and activates its payoff',()=>{const g=setup();creature(g,0,'ally','FAL-A02');const r=play(g,'FAL-A01',{targetCreatureId:'ally',destinationModuleId:1});expect(r.modules[1].creatures[0].currentScore).toBe(5);});
 it('Architect swaps friendly creatures and triggers Vestige twice',()=>{const g=setup();creature(g,0,'a');creature(g,1,'b');creature(g,2,'vestige','FAL-A04');const r=play(g,'FAL-A03',{targetCreatureId:'a',secondaryCreatureId:'b'});expect(r.modules[1].creatures[0].id).toBe('a');expect(r.modules[0].creatures.some(c=>c.id==='b')).toBe(true);expect(r.modules[2].creatures[0].currentScore).toBe(4);});
 it('Bellkeeper returns an enemy creature',()=>{const g=setup();creature(g,3,'enemy');const r=play(g,'FAL-A05',{targetCreatureId:'enemy'});expect(r.modules[3].creatures).toHaveLength(0);expect(r.resolutionResources!.player2.hand[0].id).toBe('enemy');});
 it('Bellkeeper rejects friendly targets',()=>{const g=setup();creature(g,0,'ally');const r=play(g,'FAL-A05',{targetCreatureId:'ally'});expect(r.modules[0].creatures.some(c=>c.id==='ally')).toBe(true);});
 it('Bend moves an enemy and Spire rewards that enemy',()=>{const g=setup();creature(g,3,'enemy');support(g,0,'spire','FAL-A12');const r=play(g,'FAL-A06',{targetCreatureId:'enemy',destinationModuleId:4});expect(r.modules[4].creatures[0].currentScore).toBe(6);});
 it('Retrace returns a friendly creature and draws',()=>{const g=setup();creature(g,0,'ally');const r=play(g,'FAL-A07',{targetCreatureId:'ally'});expect(r.resolutionResources!.player1.hand.map(c=>c.id)).toEqual(['ally','player1-draw']);});
 it('Retrace does not draw on failure',()=>{const r=play(setup(),'FAL-A07',{targetCreatureId:'missing'});expect(r.resolutionResources!.player1.hand).toHaveLength(0);});
 it('Sever returns a spell without preventing it',()=>{let g=setup();g=playCard(g,'player1',0,'tidal-insight','spell');g=playCard(g,'player2',3,'FAL-A08','sever',{targetSpellId:'spell'});g=passAction(g,'player1');expect(g.resolutionResources!.player1.hand[0].id).toBe('spell');expect(g.gameplayEvents?.some(e=>e.type==='onSpellPrevented')).toBe(false);});
 it('Seventh Direction and Spire reward friendly movement into owner-relative lane',()=>{const g=setup();creature(g,0,'ally','FAL-A02');support(g,4,'direction','FAL-A09');support(g,0,'spire','FAL-A12');const r=play(g,'FAL-A01',{targetCreatureId:'ally',destinationModuleId:1});expect(r.modules[1].creatures[0].currentScore).toBe(9);});
 it('Distance rewards prevention in its owner-relative lane',()=>{let g=setup();creature(g,0,'ally');support(g,3,'distance','FAL-A10');g=playCard(g,'player1',0,'tidal-insight','spell');g=playCard(g,'player2',3,'FAL-W07','counter',{targetSpellId:'spell'});g=passAction(g,'player1');expect(g.modules[0].creatures[0].currentScore).toBe(6);});
 it('Ilyr wraps around and buffs destination allies but not itself',()=>{const g=setup();creature(g,2,'ilyr','FAL-A11');creature(g,0,'ally');const r=end(g);expect(r.modules[0].creatures.find(c=>c.id==='ilyr')?.currentScore).toBe(5);expect(r.modules[0].creatures.find(c=>c.id==='ally')?.currentScore).toBe(7);});
});
