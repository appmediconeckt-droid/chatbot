import { useEffect, useRef } from "react";
import { TermsContent } from "./LandingTerms";

export default function TermsDialog({ onClose }) {
  const dialogRef = useRef(null);
  useEffect(() => { dialogRef.current?.showModal(); }, []);

  return <dialog ref={dialogRef} className="signup-terms-dialog" aria-labelledby="signup-terms-title" onClose={onClose}>
    <header className="signup-terms-dialog__header">
      <h2 id="signup-terms-title">Terms &amp; Conditions</h2>
      <button type="button" onClick={() => dialogRef.current?.close()} aria-label="Close terms">&times;</button>
    </header>
    <div className="signup-terms-dialog__body"><TermsContent /></div>
    <footer className="signup-terms-dialog__footer"><button type="button" onClick={() => dialogRef.current?.close()}>Close</button></footer>
  </dialog>;
}
