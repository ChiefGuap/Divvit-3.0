import { SleeveHero } from "@/components/landing/SleeveHero";
import { Close, Switcher } from "../_kit/Chrome";
import { Counter } from "./Counter";
import "./c.css";

/* Direction C, The Counter: the page never leaves the café in the hero film. */
export default function ProtoC() {
  return (
    <div className="pcn-page">
      <SleeveHero />
      <Counter />
      <Close />
      <Switcher current="c" />
    </div>
  );
}
