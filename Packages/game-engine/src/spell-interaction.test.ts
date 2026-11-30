import { afterEach, describe, expect, it } from "vitest";
import { CARD_REGISTRY, createCreature } from "./cards";
import { createGame, playCard, passAction } from "./engine";
import type { CardEffect, GameState } from "./types";
const ids: string[] = [];
afterEach(() => { for (const id of ids.splice(0)) delete CARD_REGISTRY[id]; });
function register(id: string, actions: CardEffect["actions"], timing: CardEffect["timing"] = "interaction") {
  ids.push(id); CARD_REGISTRY[id] = {id,name:id,element:"water",type:"spell",baseScore:0,effects:[{trigger:"onReveal",timing,actions}]}; return id;
}
function setup() { const g = createGame(); g.resolutionResources = {player1:{playerId:"player1",hand:[],deck:[],discard:[]},player2:{playerId:"player2",hand:[],deck:[],discard:[]}}; return g; }
function play(g: GameState, counter: string, third?: string) {
  g = playCard(g,"player1",0,"tidal-insight","original");
  g = playCard(g,"player2",3,counter,"counter",{targetSpellId:"original"});
  return third ? playCard(g,"player1",0,third,"response",{targetSpellId:"counter"}) : passAction(g,"player1");
}
describe("spell interaction", () => {
  it("prevents and discards exactly once", () => {
    const g = play(setup(),register("counter-test",[{type:"prevent-spell"}]));
    expect(g.resolvedCards?.filter(c=>c.id==="original")).toHaveLength(1);
    expect(g.gameplayEvents?.filter(e=>e.type==="onSpellPrevented").map(e=>e.player)).toEqual(["player1"]);
    expect(g.gameplayEvents?.some(e=>e.type==="onSpellResolved" && e.card?.id==="original")).toBe(false);
  });
  it("resolves the latest prevention first", () => {
    const c=register("counter-test",[{type:"prevent-spell"}]);
    const g=play(setup(),c,c);
    expect(g.gameplayEvents?.filter(e=>e.type==="onSpellPrevented").map(e=>e.card?.id)).toEqual(["counter"]);
    expect(g.gameplayEvents?.some(e=>e.type==="onSpellResolved" && e.card?.id==="original")).toBe(true);
  });
  it("returns a spell without prevention or discard", () => {
    const g=play(setup(),register("return-test",[{type:"return-spell-to-hand"}]));
    expect(g.resolutionResources?.player1.hand.map(c=>c.id)).toEqual(["original"]);
    expect(g.resolvedCards?.some(c=>c.id==="original")).toBe(false);
    expect(g.gameplayEvents?.some(e=>e.type==="onSpellPrevented")).toBe(false);
  });
  it("does not pay a sacrifice cost for an absent target", () => {
    let g=setup(); g.modules[3].creatures.push({...createCreature("ember-knight","cost","player2"),revealed:true});
    const c=register("cost-test",[{type:"sacrifice-creature"},{type:"prevent-spell",requiresPreviousSuccess:true}]);
    g=passAction(g,"player1"); g=playCard(g,"player2",3,c,"counter",{targetCreatureId:"cost",targetSpellId:"missing"}); g=passAction(g,"player1");
    expect(g.modules[3].creatures.some(c=>c.id==="cost")).toBe(true);
  });
});
