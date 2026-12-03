import { useState } from "react";
import { alphaCards, presets, validateAlphaDeck, type Decks } from "./alphaDecks";
import type { PlayerId } from "../../../Packages/game-engine/src/types";

export default function DeckBuilder({initial,onStart,onCancel}:{initial:Decks;onStart:(decks:Decks)=>void;onCancel:()=>void}) {
  const [decks,setDecks]=useState<Decks>(()=>({player1:[...initial.player1],player2:[...initial.player2]}));
  const [player,setPlayer]=useState<PlayerId>("player1");
  const [element,setElement]=useState("all");
  const [type,setType]=useState("all");
  const [legendary,setLegendary]=useState(false);
  const [message,setMessage]=useState("");
  const deck=decks[player];
  const count=(id:string)=>deck.filter(x=>x===id).length;
  const update=(cards:string[])=>setDecks(prev=>({...prev,[player]:cards}));
  const check=(value:Decks)=>{validateAlphaDeck(value.player1);validateAlphaDeck(value.player2);};
  const attempt=(fn:()=>void)=>{try{fn();setMessage("");}catch(e){setMessage(e instanceof Error?e.message:"Operation failed.");}};
  return <section className="alpha-builder">
    <h2>Deck Builder</h2>
    <div className="alpha-controls">
      <button onClick={()=>setPlayer("player1")} disabled={player==="player1"}>Player 1 ({decks.player1.length}/20)</button>
      <button onClick={()=>setPlayer("player2")} disabled={player==="player2"}>Player 2 ({decks.player2.length}/20)</button>
      <button onClick={()=>update([])}>Clear selected deck</button>
      <button onClick={onCancel}>Back to match</button>
    </div>
    <h3>Starter decks</h3>
    <div className="alpha-controls">{presets.map(p=><button key={p.element} onClick={()=>update([...p.cards])}>{p.name}</button>)}</div>
    <div className="alpha-controls">
      <label>Element <select value={element} onChange={e=>setElement(e.target.value)}>{["all","fire","water","wind","earth"].map(x=><option key={x}>{x}</option>)}</select></label>
      <label>Type <select value={type} onChange={e=>setType(e.target.value)}>{["all","creature","spell","support"].map(x=><option key={x}>{x}</option>)}</select></label>
      <label><input type="checkbox" checked={legendary} onChange={e=>setLegendary(e.target.checked)}/> Legendary only</label>
    </div>
    <div className="alpha-layout"><div className="alpha-collection">{Object.values(alphaCards).filter(c=>(element==="all"||c.element===element)&&(type==="all"||c.type===type)&&(!legendary||c.legendary)).map(c=><article className="alpha-card" key={c.id}>
      <small>{c.element} · {c.legendary?"Legendary ":""}{c.type} {c.type==="creature"?`· ${c.baseScore}`:""}</small><strong>{c.name}</strong><p>{c.description}</p>
      <div className="alpha-controls"><button disabled={!count(c.id)} onClick={()=>{const next=[...deck];next.splice(next.indexOf(c.id),1);update(next);}}>−</button><span>{count(c.id)}/2</span><button disabled={deck.length>=20||count(c.id)>=2} onClick={()=>update([...deck,c.id])}>+</button></div>
    </article>)}</div><aside><h3>{player==="player1"?"Player 1":"Player 2"} · {deck.length}/20</h3>{Object.keys(alphaCards).filter(id=>count(id)>0).map(id=><p key={id}>{count(id)} × {alphaCards[id].name}</p>)}</aside></div>
    <div className="alpha-controls"><button onClick={()=>attempt(()=>{check(decks);localStorage.setItem("fourfold-alpha-decks",JSON.stringify(decks));})}>Save decks</button><button onClick={()=>attempt(()=>{const raw=localStorage.getItem("fourfold-alpha-decks");if(!raw)throw new Error("No saved decks.");const value=JSON.parse(raw);if(!Array.isArray(value?.player1)||!Array.isArray(value?.player2))throw new Error("Invalid saved decks.");check(value);setDecks(value);})}>Load decks</button><button disabled={decks.player1.length!==20||decks.player2.length!==20} onClick={()=>attempt(()=>{check(decks);onStart(decks);})}>Start match</button></div>
    {message&&<p role="alert">{message}</p>}
  </section>;
}
