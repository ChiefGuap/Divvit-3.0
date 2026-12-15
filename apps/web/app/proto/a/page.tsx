import { SleeveHero } from "@/components/landing/SleeveHero";
import { Close, Switcher } from "../_kit/Chrome";
import { FlatSleeve } from "./FlatSleeve";
import { OrderSheet } from "./OrderSheet";
import "./a.css";

/* Direction A, The Flat Sleeve: the page is printed matter. */
export default function ProtoA() {
  return (
    <div className="pa">
      <SleeveHero />
      <FlatSleeve />
      <OrderSheet />
      <Close />
      <Switcher current="a" />
    </div>
  );
}
