import { afterEach, describe, expect, it } from "vitest";
import { CARD_REGISTRY, createCreature, createSupport } from "./cards";
import { createGame, playCard, passAction } from "./engine";
import type { CardDefinition, GameState } from "./types";
const ids: string[] = [];
afterEach(()=>{for(const id of ids.splice(0)) delete CARD_REGISTRY[id];});
function register(id:string, options:Partial<CardDefinition>){ids.push(id); CARD_REGISTRY[id]={id,name:id,element:"wind",baseScore:3,effects:[],...options};return id;}
function creature(g:GameState,m:number,card:string,id:string){g.modules[m].creatures.push({...createCreature(card,id,g.modules[m].owner),revealed:true});}
function support(g:GameState,m:number,card:string,id:string){g.modules[m].supports!.push({...createSupport(card,id,"player1"),revealed:true});}
function end(g:GameState){return passAction(passAction(passAction(g,"player1"),"player2"),"player1");}
describe("Alpha advanced effects",()=>{
 it("cycles from last module to first and buffs destination allies",()=>{
 const g=createGame();const id=register("cyclic",{effects:[{trigger:"onTurnEnd",actions:[{type:"move-creature",target:"source",cyclic:true}]},{trigger:"onCreatureMoved",relationship:"self",actions:[{type:"increase-score",target:"friendly-in-event-destination",excludeSource:true,amount:2},{type:"reduce-score",target:"source",friendly:true,amount:1}]}]});
 creature(g,2,id,"cyclic");creature(g,0,"ember-knight","ally");const r=end(g);expect(r.modules[0].creatures.find(c=>c.id==="cyclic")?.currentScore).toBe(2);expect(r.modules[0].creatures.find(c=>c.id==="ally")?.currentScore).toBe(7);
 });
 it("blocks cyclic movement and its payoff under lane restriction",()=>{
 const g=createGame();creature(g,0,register("cyclic",{effects:[{trigger:"onTurnEnd",actions:[{type:"move-creature",target:"source",cyclic:true}]}]}),"cyclic");support(g,3,register("anchor",{type:"support",continuousEffects:[{type:"prevent-friendly-lane-movement"}]}),"anchor");expect(end(g).modules[0].creatures[0].id).toBe("cyclic");
 });
 it("rewards movement into the support owner's lane",()=>{
 const g=createGame();creature(g,0,"ember-knight","ally");support(g,4,register("destination",{type:"support",effects:[{trigger:"onCreatureMoved",relationship:"friendly",destinationInFriendlyLane:true,actions:[{type:"increase-score",target:"event-card",amount:2}]}]}),"destination");const r=passAction(passAction(playCard(g,"player1",0,"gale-wanderer","mover",{targetCreatureId:"ally",destinationModuleId:1}),"player2"),"player1");expect(r.modules[1].creatures[0].currentScore).toBe(7);
 });
 it("allows explicit enemy movement rewards",()=>{
 const g=createGame();creature(g,3,"ember-knight","enemy");support(g,0,register("spire",{type:"support",effects:[{trigger:"onCreatureMoved",relationship:"enemy",actions:[{type:"increase-score",target:"event-card",enemy:true,amount:1}]}]}),"spire");const r=passAction(passAction(playCard(g,"player1",0,"displacement","move",{targetCreatureId:"enemy",destinationModuleId:4}),"player2"),"player1");expect(r.modules[4].creatures[0].currentScore).toBe(6);
 });
 it("locks the prevented spell's module, not a selected module",()=>{
 const g=createGame();const id=register("petrify",{type:"spell",effects:[{trigger:"onReveal",timing:"interaction",actions:[{type:"prevent-spell"},{type:"lock-module",duration:"round",preventedSpellModule:true,requiresPreviousSuccess:true}]}]});const r=playCard(playCard(passAction(g,"player1"),"player2",4,"tidal-insight","enemy"),"player1",0,id,"counter",{targetSpellId:"enemy",targetModuleId:2});expect(r.modules[4].lockedThroughTurn).toBe("round");expect(r.modules[2].lockedThroughTurn).toBeUndefined();
 });
 it.each([true,false])("only existing supports receive deferred spell-play events (%s)",existing=>{
 const g=createGame();creature(g,0,"ember-knight","ally");const id=register("crucible",{type:"support",effects:[{trigger:"onSpellPlayed",relationship:"friendly",actions:[{type:"reduce-score",friendly:true,target:"friendly-in-source-lane",amount:2}]}]});if(existing)support(g,0,id,"crucible");const a=playCard(g,"player1",0,"tidal-insight","spell");expect(a.modules[0].creatures[0].currentScore??5).toBe(5);const b=passAction(a,"player2");const r=existing?passAction(b,"player1"):playCard(b,"player1",0,id,"crucible");expect(r.modules[0].creatures[0].currentScore??5).toBe(existing?3:5);
 });
});
