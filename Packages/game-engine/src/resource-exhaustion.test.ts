import { describe, expect, it } from "vitest";
import { createMatch, passMatchAction, playMatchCard, getMatchActor, getPlayerCardCounts } from "./match";
import type { MatchState } from "./match";
function setup(size=1, hand=size) {
 const deck=Array<string>(size).fill("ember-knight");
 return createMatch({decks:{player1:deck,player2:deck},deckRules:{deckSize:size,maxCopies:size,startingHandSize:hand},random:()=>0});
}
function finish(m:MatchState) { while(m.status==="playing" && m.game.turn===1 && m.game.round===1) m=passMatchAction(m,getMatchActor(m)!); return m; }
describe("resource exhaustion",()=>{
 it("waits until resolution before awarding opponent victory",()=>{const m=setup();const p=playMatchCard(m,"player1",0,m.players.player1.hand[0].id);expect(p.status).toBe("playing");const r=finish(p);expect(r.status).toBe("finished");expect(r.winner).toBe("player2");expect(r.endReason).toBe("resource-exhaustion");expect(getPlayerCardCounts(r,"player1").total).toBe(1);expect(getMatchActor(r)).toBeNull();expect(()=>passMatchAction(r,"player2")).toThrow();});
 it("draws when both players exhaust in the same turn",()=>{let m=setup();m=playMatchCard(m,"player1",0,m.players.player1.hand[0].id);m=playMatchCard(m,"player2",3,m.players.player2.hand[0].id);m=finish(m);expect(m.status).toBe("finished");expect(m.winner).toBeNull();expect(m.endReason).toBe("mutual-exhaustion");});
 it("does not exhaust an empty hand with cards in deck",()=>{let m=setup(2,1);m=playMatchCard(m,"player1",0,m.players.player1.hand[0].id);m=finish(m);expect(m.status).toBe("playing");expect(m.players.player1.hand.length).toBe(1);});
 it("does not exhaust an empty deck with cards in hand",()=>{const m=finish(setup());expect(m.status).toBe("playing");expect(m.endReason).toBeUndefined();});
 it("prioritizes a second round win over exhaustion",()=>{let m=setup(2);m={...m,roundWins:{player1:1,player2:0},game:{...m.game,turn:3}};m=playMatchCard(m,"player1",0,m.players.player1.hand[0].id);m=passMatchAction(m,"player2");m=playMatchCard(m,"player1",1,m.players.player1.hand[0].id);expect(m.status).toBe("finished");expect(m.winner).toBe("player1");expect(m.endReason).toBe("round-victory");expect(m.roundWins.player1).toBe(2);});
});
