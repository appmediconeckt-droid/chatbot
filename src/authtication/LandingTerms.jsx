import { useEffect } from "react";
import { Link } from "react-router-dom";
import { FaArrowLeft, FaCheckCircle, FaChevronDown, FaFileAlt } from "react-icons/fa";
import { logoIconCompact } from "../assets/brandAssets";
import terms from "./terms-content.txt?raw";
import "./LandingPrivacyPolicy.css";
import "../Component/Settings/PrivacyPolicy.css";
import "./LandingTerms.css";

const blocks = terms.trim().split(/\r?\n\s*\r?\n/);
const sections = [];
for (const block of blocks.slice(3)) {
  const lines = block.split(/\r?\n/);
  if (/^\d+\.\s/.test(lines[0])) {
    sections.push({ title: lines[0], blocks: lines.slice(1).length ? [lines.slice(1).join("\n")] : [] });
  } else if (sections.length) {
    sections[sections.length - 1].blocks.push(block);
  }
}

function linkedText(text) {
  return text.split(/(https?:\/\/[^\s]+|support@humaeli\.com)/g).map((part, index) => {
    if (part === "support@humaeli.com") return <a key={index} href={`mailto:${part}`}>{part}</a>;
    if (/^https?:\/\//.test(part)) {
      const url = part.replace(/[.,]$/, "");
      return <span key={index}><a href={url} target="_blank" rel="noopener noreferrer">{url}</a>{part.slice(url.length)}</span>;
    }
    return part;
  });
}

export function TermsContent() {
  return <div className="landing-terms privacy-policy privacy-policy--public">
    <header className="privacy-policy-public-hero">
      <div className="privacy-policy-public-hero-icon"><FaFileAlt aria-hidden="true" /></div>
      <div><h2>Terms &amp; Conditions</h2><p>{blocks[2]}</p><span className="privacy-policy-public-updated"><FaCheckCircle aria-hidden="true" /> {blocks[1]}</span></div>
    </header>
    <div className="privacy-policy-content">
      {sections.map((section) => <details className="privacy-policy-expandable" key={section.title}>
        <summary><span className="privacy-policy-expandable-header"><i><FaFileAlt aria-hidden="true" /></i>{section.title}</span><FaChevronDown aria-hidden="true" /></summary>
        <div className="privacy-policy-expandable-content">{section.blocks.map((block, index) => {
        const lines = block.split(/\r?\n/);
        if (lines.every(line => line.startsWith("- "))) return <ul key={index}>{lines.map((line, i) => <li key={i}>{linkedText(line.slice(2))}</li>)}</ul>;
        return <p key={index}>{lines.map((line, i) => <span key={i}>{i > 0 && <br />}{linkedText(line)}</span>)}</p>;
      })}</div></details>)}
    </div>
  </div>;
}

export default function LandingTerms() {
  useEffect(() => { document.title = "Terms & Conditions | Humaeli"; }, []);
  return <div className="landing-privacy-page">
    <header className="landing-privacy-nav">
      <Link to="/" className="landing-privacy-brand" aria-label="Humaeli home"><img src={logoIconCompact} alt="Humaeli Logo" className="landing-privacy-logo" /></Link>
      <Link to="/" className="landing-privacy-back"><FaArrowLeft aria-hidden="true" /> Back to home</Link>
    </header>
    <main className="landing-privacy-main">
      <h1 className="landing-privacy-title">Terms &amp; Conditions</h1>
      <TermsContent />
    </main>
  </div>;
}
