import { afterEach, describe, expect, it } from "vitest";
import { CARD_REGISTRY } from "./cards";
import { createMatch, playMatchCard, passMatchAction, submitMatchDecision, getMatchActor, getPlayerCardCounts } from "./match";
const id = "test-reorder";
afterEach(()=>{delete CARD_REGISTRY[id];});
function setup(amount=3){
 CARD_REGISTRY[id]={id,name:id,element:"water",baseScore:3,effects:[{trigger:"onReveal",actions:[{type:"reorder-deck",amount},{type:"draw-cards",amount:1,requiresPreviousSuccess:true}]}]};
 const deck=["ember-knight","ember-knight","ember-knight",id,id,id];
 const m=createMatch({decks:{player1:deck,player2:deck},deckRules:{deckSize:6,maxCopies:3,startingHandSize:3},random:()=>0});
 const card=m.players.player1.hand.find(c=>c.cardId===id)!;
 return passMatchAction(passMatchAction(playMatchCard(m,"player1",0,card.id),"player2"),"player1");
}
describe("interactive resolution",()=>{
 it("pauses without advancing or drawing",()=>{const m=setup();expect(m.game.turn).toBe(1);expect(m.game.pendingDecision?.cardInstanceIds.length).toBe(3);expect(getMatchActor(m)).toBeNull();expect(m.players.player1.deck.length).toBe(3);expect(getPlayerCardCounts(m,"player1").total).toBe(6);});
 it("resumes serialized state and draws in submitted order",()=>{const m=setup();const d=m.game.pendingDecision!;const order=[...d.cardInstanceIds].reverse();const r=submitMatchDecision(JSON.parse(JSON.stringify(m)),"player1",d.id,order);expect(r.game.turn).toBe(2);expect(r.game.pendingDecision).toBeUndefined();expect(r.players.player1.hand.slice(-2).map(c=>c.id)).toEqual(order.slice(0,2));expect(m.players.player1.deck.length).toBe(3);expect(getPlayerCardCounts(r,"player1").total).toBe(6);});
 it("rejects wrong player, stale id and duplicate ids",()=>{const m=setup();const d=m.game.pendingDecision!;expect(()=>submitMatchDecision(m,"player2",d.id,d.cardInstanceIds)).toThrow();expect(()=>submitMatchDecision(m,"player1","stale",d.cardInstanceIds)).toThrow();expect(()=>submitMatchDecision(m,"player1",d.id,Array(3).fill(d.cardInstanceIds[0]))).toThrow();});
 it("rejects ordinary passes while suspended",()=>{const m=setup();expect(()=>passMatchAction(m,"player1")).toThrow();});
 it("does not pause for a single card inspection",()=>{const m=setup(1);expect(m.game.pendingDecision).toBeUndefined();expect(m.game.turn).toBe(2);});
});
