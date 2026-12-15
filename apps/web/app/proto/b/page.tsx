import { SleeveHero } from "@/components/landing/SleeveHero";
import { Close, Switcher } from "../_kit/Chrome";
import { Neighborhood } from "./Neighborhood";
import "./b.css";

/* Direction B, Ten Blocks: the page is a paper model of a neighborhood. */
export default function ProtoB() {
  return (
    <div className="pb-page">
      <SleeveHero />
      <Neighborhood />
      <Close />
      <Switcher current="b" />
    </div>
  );
}
