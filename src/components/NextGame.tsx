"use client";
import Link from "next/link";
import { Game } from "./Game";

export const NextGame = () => (
  <Game warriors={() => <Link className="btn" href="/warriors">Warriors</Link>} />
);
