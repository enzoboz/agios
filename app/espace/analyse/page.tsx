"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  analyserTexte,
  synthese,
  type Categorie,
  type LigneFrais,
} from "@/lib/frais";

const NOMS: Record<Categorie, string> = {
  commission_intervention: "Commissions d'intervention",
  rejet: "Rejets",
  cotisation: "Cotisations",
  option: "Options et assurances",
  autre: "Autres frais",
};

function euros(n: number) {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
  }).format(n);
}

export default function Analyse() {
  const [pret, setPret] = useState(false);
  const [texte, setTexte] = useState("");
  const [lignes, setLignes] = useState<LigneFrais[] | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) window.location.href = "/compte";
      else setPret(true);
    });
  }, []);

  if (!pret) return <main className="min-h-screen" />;

  const resume = lignes ? synthese(lignes) : null;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col px-5 pb-12 pt-6">
      <a href="/espace" className="flex min-h-11 items-center text-sapin">
        ← Mon espace
      </a>

      <h1 className="mt-4 font-titre text-3xl font-semibold leading-tight text-sapin">
        Colle le texte de ton relevé.
      </h1>
      <p className="mt-3 text-sapin/80">
        Ouvre ton relevé (PDF ou appli de ta banque), sélectionne la liste des
        opérations, copie-la et colle-la ici. L&apos;analyse se fait sur ton
        appareil : ton relevé n&apos;est pas envoyé.
      </p>

      <textarea
        value={texte}
        onChange={(e) => setTexte(e.target.value)}
        placeholder="Colle ici tes opérations, une par ligne, avec la date et le montant."
        className="mt-5 min-h-56 w-full rounded-xl border-2 border-sapin/20 bg-white p-4 text-base"
      />

      <button
        onClick={() => setLignes(analyserTexte(texte))}
        disabled={!texte.trim()}
        className="mt-4 flex min-h-14 items-center justify-center rounded-xl bg-brule px-6 text-lg font-semibold text-white disabled:opacity-50"
      >
        Repérer mes frais
      </button>

      {lignes && resume ? (
        lignes.length === 0 ? (
          <p className="mt-8 rounded-xl border-2 border-sapin/20 p-4">
            Aucun frais repéré. Vérifie que tu as bien copié les lignes
            d&apos;opérations, avec leur date et leur montant.
          </p>
        ) : (
          <>
            <section className="mt-8 rounded-2xl bg-sapin p-6 text-creme">
              <p className="text-sm uppercase tracking-wide text-creme/70">
                Frais repérés sur la période collée
              </p>
              <p className="mt-2 font-titre text-5xl font-semibold">
                {euros(resume.total)}
              </p>
              <p className="mt-3 text-lg">
                Dont au-dessus des plafonds légaux :{" "}
                <strong>{euros(resume.depassement)}</strong>
              </p>
              <ul className="mt-4 space-y-1 border-t border-creme/20 pt-4">
                {(Object.keys(NOMS) as Categorie[])
                  .filter((c) => resume.parCategorie[c] > 0)
                  .map((c) => (
                    <li key={c} className="flex justify-between">
                      <span>{NOMS[c]}</span>
                      <span className="font-semibold">
                        {euros(resume.parCategorie[c])}
                      </span>
                    </li>
                  ))}
              </ul>
            </section>

            <h2 className="mt-8 font-titre text-2xl font-semibold text-sapin">
              Les lignes repérées
            </h2>
            <ul className="mt-3 divide-y divide-sapin/15">
              {lignes.map((l, i) => (
                <li key={i} className="flex justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium">{l.libelle}</p>
                    <p className="text-sm text-sapin/70">
                      {l.date || "date inconnue"} · {NOMS[l.categorie]}
                    </p>
                    {l.excedent > 0 ? (
                      <p className="text-sm font-semibold text-brule">
                        {euros(l.excedent)} au-dessus du plafond
                      </p>
                    ) : null}
                  </div>
                  <p className="font-semibold">{euros(l.montant)}</p>
                </li>
              ))}
            </ul>

            <p className="mt-6 text-sm text-sapin/70">
              Repérage automatique : vérifie chaque ligne. Les frais sous le
              plafond peuvent aussi être négociés avec ta banque.
            </p>
          </>
        )
      ) : null}
    </main>
  );
}
