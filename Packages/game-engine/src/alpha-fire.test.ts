import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CARD_REGISTRY, createCreature } from "./cards";
import { ALPHA_FIRE } from "./alphaFire";
import { registerAlphaCards } from "./registerAlpha";
import { createGame, playCard, passAction } from "./engine";
import type { GameState, EffectTargets } from "./types";
beforeEach(registerAlphaCards);
afterEach(() => { for (const id of Object.keys(ALPHA_FIRE)) delete CARD_REGISTRY[id]; });
function creature(g: GameState, module: number, id: string, card = "ember-knight", score?: number) {
  g.modules[module].creatures.push({...createCreature(card,id,g.modules[module].owner), revealed:true, ...(score === undefined ? {} : {currentScore:score})});
}
function play(g: GameState, card: string, module=0, targets: EffectTargets={}) {
  return passAction(passAction(playCard(g,"player1",module,card,"played",targets),"player2"),"player1");
}
describe("Alpha Fire",()=>{
  it("registers twelve official cards with two legendary cards",()=>{
    expect(Object.keys(ALPHA_FIRE)).toHaveLength(12);
    expect(Object.values(ALPHA_FIRE).filter(c=>c.legendary)).toHaveLength(2);
    for(const c of Object.values(ALPHA_FIRE)) expect(CARD_REGISTRY[c.id]).toEqual(c);
  });
  it("Knight reduces enemy score",()=>{
    const g=createGame(); creature(g,3,"enemy");
    expect(play(g,"FAL-F01",0,{targetCreatureId:"enemy"}).modules[3].creatures[0].currentScore).toBe(3);
  });
  it.each([4,5])("Executioner checks current score %i",score=>{
    const g=createGame(); creature(g,3,"enemy","ember-knight",score);
    expect(play(g,"FAL-F02",0,{targetCreatureId:"enemy"}).modules[3].creatures).toHaveLength(score===4?0:1);
  });
  it("Debt sacrifices an ally and triggers Revenant",()=>{
    const g=createGame(); creature(g,0,"ally"); creature(g,0,"revenant","FAL-F03"); creature(g,3,"enemy");
    const r=play(g,"FAL-F07",0,{sacrificeCreatureId:"ally",targetCreatureId:"enemy"});
    expect(r.modules[0].creatures.map(c=>c.id)).toEqual(["revenant"]);
    expect(r.modules[0].creatures[0].currentScore).toBe(5);
    expect(r.modules[3].creatures[0].currentScore).toBe(1);
  });
  it("Debt does not reduce score if sacrifice fails",()=>{
    const g=createGame(); creature(g,3,"enemy");
    expect(play(g,"FAL-F07",0,{sacrificeCreatureId:"missing",targetCreatureId:"enemy"}).modules[3].creatures[0].currentScore).toBe(5);
  });
  it("Martyr triggers after sacrifice",()=>{
    const g=createGame(); creature(g,0,"martyr","FAL-F04"); creature(g,3,"enemy");
    const r=play(g,"FAL-F07",0,{sacrificeCreatureId:"martyr"});
    expect(r.modules[3].creatures[0].currentScore).toBe(3);
  });
  it("Reduce to Cinders reduces enemy score by three",()=>{
    const g=createGame(); creature(g,3,"enemy");
    expect(play(g,"FAL-F06",0,{targetCreatureId:"enemy"}).modules[3].creatures[0].currentScore).toBe(2);
  });
  it("Smoldering Veil targets the owner's enemy lane",()=>{
    const g=createGame(); creature(g,0,"ally"); creature(g,3,"enemy"); creature(g,4,"other");
    const r=play(g,"FAL-F10",3);
    expect(r.modules[0].creatures[0].currentScore).toBe(5);
    expect(r.modules[3].creatures[0].currentScore).toBe(4);
    expect(r.modules[4].creatures[0].currentScore).toBe(5);
  });
  it("Vhalakor triggers once per sacrificed ally and loses three score",()=>{
    const g=createGame(); creature(g,0,"a"); creature(g,0,"b"); creature(g,3,"enemy");
    const r=play(g,"FAL-F11");
    expect(r.modules[0].creatures.map(c=>c.id)).toEqual(["played"]);
    expect(r.modules[0].creatures[0].currentScore).toBe(6);
    expect(r.modules[3].creatures[0].currentScore).toBe(1);
  });
});
