import { afterEach, describe, expect, it } from "vitest";http://127.0.0.1:54783/signin?nonce=2YgEBxnr4tp4pSQKOLjP3w==
import { CARD_REGISTRY, createCreature } from "./cards";
import { createGame, playCard, passAction } from "./engine";
import type { CardDefinition, EffectAction, GameState } from "./types";
const ids: string[] = [];
afterEach(() => { for (const id of ids.splice(0)) delete CARD_REGISTRY[id]; });
function register(id: string, options: Partial<CardDefinition>) {
  ids.push(id); CARD_REGISTRY[id] = {id,name:id,element:"earth",baseScore:3,effects:[],...options}; return id;
}
function creature(g: GameState, module: number, card: string, id: string, score?: number) {
  g.modules[module].creatures.push({...createCreature(card,id,g.modules[module].owner),revealed:true,...(score === undefined ? {} : {currentScore:score})});
}
function cast(g: GameState, actions: EffectAction[], targets = {}) {
  const id = register("primitive-spell",{type:"spell",baseScore:0,effects:[{trigger:"onReveal",actions}]});
  return passAction(passAction(playCard(g,"player1",0,id,"spell",targets),"player2"),"player1");
}
describe("Alpha core primitives", () => {
  it.each([4,5])("checks current destruction threshold at score %i", score => {
    const g=createGame(); creature(g,3,"ember-knight","enemy",score);
    const r=cast(g,[{type:"destroy-creature",maxScore:4}],{targetCreatureId:"enemy"});
    expect(r.modules[3].creatures.length).toBe(score===4?0:1);
    expect(g.modules[3].creatures).toHaveLength(1);
  });
  it("resists enemy destruction",()=>{
    const g=createGame(); creature(g,3,register("immune",{continuousEffects:[{type:"resist-enemy-destruction"}]}),"enemy");
    expect(cast(g,[{type:"destroy-creature"}],{targetCreatureId:"enemy"}).modules[3].creatures).toHaveLength(1);
  });
  it("blocks an entire swap if one creature resists",()=>{
    const g=createGame(); creature(g,3,register("immune",{continuousEffects:[{type:"resist-enemy-movement"}]}),"a"); creature(g,4,"ember-knight","b");
    const r=cast(g,[{type:"swap-creatures"}],{targetCreatureId:"a",secondaryCreatureId:"b"});
    expect(r.modules[3].creatures[0].id).toBe("a"); expect(r.modules[4].creatures[0].id).toBe("b");
  });
  it("executes a removed creature's self death trigger",()=>{
    const g=createGame(); creature(g,0,register("martyr",{effects:[{trigger:"onCreatureSacrificed",relationship:"self",actions:[{type:"reduce-score",amount:2,target:"enemy-in-opposing-module"}]}]}),"martyr"); creature(g,3,"ember-knight","enemy");
    const r=cast(g,[{type:"sacrifice-creature"}],{targetCreatureId:"martyr"}); expect(r.modules[3].creatures[0].currentScore).toBe(3);
  });
  it("sacrifices other friendly creatures individually",()=>{
    const g=createGame(); creature(g,0,"ember-knight","a"); creature(g,0,"ember-knight","b");
    const id=register("legend",{effects:[{trigger:"onReveal",actions:[{type:"sacrifice-creature",target:"friendly-in-source-module",excludeSource:true}]},{trigger:"onCreatureSacrificed",relationship:"friendly",excludeSelfEvent:true,actions:[{type:"increase-score",target:"source",amount:2}]}]});
    const r=passAction(passAction(playCard(g,"player1",0,id,"legend"),"player2"),"player1");
    expect(r.modules[0].creatures.map(c=>c.id)).toEqual(["legend"]); expect(r.modules[0].creatures[0].currentScore).toBe(7);
  });
  it("targets the owner's lane even from an enemy module",()=>{
    const g=createGame(); creature(g,0,"ember-knight","ally"); creature(g,3,"ember-knight","enemy");
    const id=register("lane-support",{type:"support",baseScore:0,effects:[{trigger:"onReveal",actions:[{type:"increase-score",target:"friendly-in-source-lane",amount:2}]}]});
    const r=passAction(passAction(playCard(g,"player1",3,id,"support"),"player2"),"player1"); expect(r.modules[0].creatures[0].currentScore).toBe(7);
  });
});
