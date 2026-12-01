"use client";
import { useEffect } from "react";

// People who tap the Facebook link land on the home page (the scraper doesn't run this).
export default function Home() {
  useEffect(() => { window.location.replace("/" + (window.location.search.includes("fbclid") ? window.location.search : "")); }, []);
  return <p style={{ fontFamily: "sans-serif", padding: 24 }}>Opening MyanNet… <a href="/">www.myannet.app</a></p>;
}
