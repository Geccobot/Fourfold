import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CARD_REGISTRY, createCreature } from "./cards";
import { ALPHA_FIRE } from "./alphaFire";
import { ALPHA_WATER } from "./alphaWater";
import { registerAlphaCards } from "./registerAlpha";
import { createGame, playCard, passAction } from "./engine";
import { createMatch, playMatchCard, passMatchAction, submitMatchDecision } from "./match";
import type { GameState, PlayerId } from "./types";
beforeEach(registerAlphaCards);
afterEach(()=>{for(const id of Object.keys({...ALPHA_FIRE,...ALPHA_WATER})) delete CARD_REGISTRY[id];});
function setup(hand=3,deck=8){
 const g=createGame();
 const resources=(playerId:PlayerId)=>({playerId,hand:Array.from({length:hand},(_,i)=>({id:`${playerId}-h${i}`,cardId:"ember-knight",owner:playerId})),deck:Array.from({length:deck},(_,i)=>({id:`${playerId}-d${i}`,cardId:"ember-knight",owner:playerId})),discard:[]});
 g.resolutionResources={player1:resources("player1"),player2:resources("player2")};return g;
}
function creature(g:GameState,m:number,id:string,card:string){g.modules[m].creatures.push({...createCreature(card,id,g.modules[m].owner),revealed:true});}
function play(g:GameState,id:string){return passAction(passAction(playCard(g,"player1",0,id,"played"),"player2"),"player1");}
describe("Alpha Water",()=>{
 it("registers twelve Water cards and preserves Fire",()=>{expect(Object.keys(ALPHA_WATER)).toHaveLength(12);expect(Object.values(ALPHA_WATER).filter(c=>c.legendary)).toHaveLength(2);for(const c of Object.values({...ALPHA_FIRE,...ALPHA_WATER}))expect(CARD_REGISTRY[c.id]).toEqual(c);});
 it("Scholar draws one",()=>{expect(play(setup(),"FAL-W01").resolutionResources!.player1.hand).toHaveLength(4);});
 it("Many-Eyed pauses and resumes with reordered deck",()=>{const deck=["ember-knight","ember-knight","ember-knight","FAL-W02","FAL-W02","FAL-W02"];let m=createMatch({decks:{player1:deck,player2:deck},deckRules:{deckSize:6,maxCopies:3,startingHandSize:3},random:()=>0});m=passMatchAction(passMatchAction(playMatchCard(m,"player1",0,m.players.player1.hand.find(c=>c.cardId==="FAL-W02")!.id),"player2"),"player1");const d=m.game.pendingDecision!;expect(d.cardInstanceIds).toHaveLength(3);const order=[...d.cardInstanceIds].reverse();m=submitMatchDecision(m,"player1",d.id,order);expect(m.players.player1.hand.at(-1)?.id).toBe(order[0]);expect(m.game.turn).toBe(2);});
 it("Disciple gains at most three per turn",()=>{let g=setup();creature(g,0,"disciple","FAL-W03");g=playCard(g,"player1",0,"FAL-W06","first");g=passAction(g,"player2");g=playCard(g,"player1",0,"FAL-W06","second");expect(g.modules[0].creatures[0].currentScore).toBe(5);});
 it("That Which Thinks gains at most twice per turn",()=>{let g=setup(5);creature(g,0,"thinker","FAL-W04");g=playCard(g,"player1",0,"FAL-W08","first");g=passAction(g,"player2");g=playCard(g,"player1",0,"FAL-W08","second");expect(g.modules[0].creatures[0].currentScore).toBe(8);expect(g.resolutionResources!.player2.hand).toHaveLength(1);});
 it.each([["FAL-W05",2],["FAL-W06",3]] as const)("%s discards then draws",(id,n)=>{const r=play(setup(),id);expect(r.resolutionResources!.player1.hand).toHaveLength(2+n);expect(r.resolutionResources!.player1.discard).toHaveLength(1);});
 it("Beneath Reason does not draw without a discard",()=>{expect(play(setup(0),"FAL-W06").resolutionResources!.player1.hand).toHaveLength(0);});
 it("Forbidden Silence prevents and compensates the opponent",()=>{let g=setup();g=playCard(g,"player1",0,"tidal-insight","original");g=playCard(g,"player2",3,"FAL-W07","counter",{targetSpellId:"original"});g=passAction(g,"player1");expect(g.resolutionResources!.player1.hand).toHaveLength(5);expect(g.resolvedCards?.some(c=>c.id==="original")).toBe(true);expect(g.gameplayEvents?.some(e=>e.type==="onSpellPrevented"&&e.card?.id==="original")).toBe(true);});
 it("Forbidden Silence does not compensate an invalid target",()=>{let g=setup();g=passAction(g,"player1");g=playCard(g,"player2",3,"FAL-W07","counter",{targetSpellId:"missing"});g=passAction(g,"player1");expect(g.resolutionResources!.player1.hand).toHaveLength(3);});
 it("Archive and Vaelith reward friendly prevention",()=>{let g=setup();creature(g,0,"vaelith","FAL-W11");g.modules[0].supports!.push({id:"archive",cardId:"FAL-W09",name:"Archive",element:"water",owner:"player1",revealed:true});g=playCard(g,"player1",0,"tidal-insight","original");g=playCard(g,"player2",3,"FAL-W07","counter",{targetSpellId:"original"});g=passAction(g,"player1");expect(g.modules[0].creatures[0].currentScore).toBe(6);expect(g.resolutionResources!.player1.hand).toHaveLength(9);});
 it("Vaelith loses score when a friendly spell resolves",()=>{const g=setup();creature(g,0,"vaelith","FAL-W11");expect(play(g,"FAL-W08").modules[0].creatures[0].currentScore).toBe(1);});
 it("Communion buffs owner-relative lane and caps at two",()=>{let g=setup(5);creature(g,0,"ally","ember-knight");creature(g,3,"enemy","ember-knight");g.modules[3].supports!.push({id:"coil",cardId:"FAL-W10",name:"Coil",element:"water",owner:"player1",revealed:true});g=passAction(g,"player1");g=playCard(g,"player2",3,"FAL-W08","discard");g=playCard(g,"player1",0,"FAL-W06","reason");expect(g.modules[0].creatures[0].currentScore).toBe(7);expect(g.modules[3].creatures[0].currentScore).toBe(5);});
 it("Eye buffs per draw and discards two at turn end",()=>{let g=setup();creature(g,0,"ally","ember-knight");g.modules[0].supports!.push({id:"eye",cardId:"FAL-W12",name:"Eye",element:"water",owner:"player1",revealed:true});g=play(g,"FAL-W06");expect(g.modules[0].creatures[0].currentScore).toBe(8);expect(g.resolutionResources!.player1.hand).toHaveLength(3);expect(g.resolutionResources!.player1.discard).toHaveLength(3);});
});
