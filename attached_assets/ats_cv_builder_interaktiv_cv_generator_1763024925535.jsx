import React, { useState, useRef } from "react";

// ATS CV Builder - single-file React component
// - Tailwind CSS utility classes used for styling (no imports required)
// - Features: form-based input, add/remove experiences, live ATS-friendly preview,
//   copy-to-clipboard for sections, export HTML, and "Print / Save as PDF" using window.print().

export default function ATSCvBuilder() {
  const [name, setName] = useState("Fornavn Etternavn");
  const [phone, setPhone] = useState("+47 999 99 999");
  const [email, setEmail] = useState("fornavn.etternavn@email.com");
  const [linkedin, setLinkedin] = useState("linkedin.com/in/fornavnetternavn");
  const [location, setLocation] = useState("Oslo, Norge");
  const [profile, setProfile] = useState(
    "Kort og målrettet oppsummering (2–3 linjer). Fokuser på rolle, nøkkelferdigheter og resultater."
  );

  const [skillsText, setSkillsText] = useState(
    "Prosjektledelse (Agile / Scrum / Prince2), CRM: HubSpot, Salesforce, Dataanalyse: Excel, Power BI, Kommunikasjon"
  );

  const [experiences, setExperiences] = useState([
    {
      title: "Prosjektleder",
      company: "DigitalBedrift AS",
      location: "Oslo",
      dateRange: "Mars 2021 – Nåværende",
      bullets: [
        "Ledet utvikling av webapplikasjoner med fokus på brukervennlighet og skalerbarhet.",
        "Implementerte CRM-system (HubSpot) som økte salgsoppfølgingseffektivitet med 30 %.",
        "Samarbeidet med tverrfaglige team for å levere prosjekter innen tids- og budsjettmål.",
      ],
    },
  ]);

  const [education, setEducation] = useState([
    { degree: "Master i informatikk", school: "Universitetet i Oslo", years: "2016 – 2018" },
    { degree: "Bachelor i økonomi og administrasjon", school: "BI Handelshøyskolen", years: "2013 – 2016" },
  ]);

  const [certsText, setCertsText] = useState(
    "Google Data Analytics Certificate (Coursera, 2024); PRINCE2 Foundation (Axelos, 2023); HubSpot Marketing Software (2022)"
  );

  const [languagesText, setLanguagesText] = useState("Norsk – Morsmål; Engelsk – Flytende");

  const previewRef = useRef(null);

  // Helpers
  function addExperience() {
    setExperiences([
      ...experiences,
      { title: "Stillingstittel", company: "Arbeidsgiver", location: "Sted", dateRange: "År – År", bullets: ["Ansvar / resultat 1"] },
    ]);
  }

  function removeExperience(index) {
    setExperiences(experiences.filter((_, i) => i !== index));
  }

  function updateExperience(index, key, value) {
    const copy = [...experiences];
    copy[index][key] = value;
    setExperiences(copy);
  }

  function updateExperienceBullet(index, bulletIndex, value) {
    const copy = [...experiences];
    copy[index].bullets[bulletIndex] = value;
    setExperiences(copy);
  }

  function addBullet(index) {
    const copy = [...experiences];
    copy[index].bullets.push("Ny ansvar / resultat");
    setExperiences(copy);
  }

  function removeBullet(index, bIndex) {
    const copy = [...experiences];
    copy[index].bullets = copy[index].bullets.filter((_, i) => i !== bIndex);
    setExperiences(copy);
  }

  async function copySectionText(text) {
    try {
      await navigator.clipboard.writeText(text);
      alert("Kopiert til utklippstavlen");
    } catch (e) {
      alert("Kopiering feilet — tillat clipboard-tilgang eller kopier manuelt.");
    }
  }

  function buildPlainTextCV() {
    // Build a plain-text ATS-friendly version
    const lines = [];
    lines.push(name);
    lines.push(`${phone} | ${email}`);
    lines.push(`${linkedin} | ${location}`);
    lines.push("\nPROFESJONELL PROFIL\n");
    lines.push(profile);

    lines.push("\nNØKKELFERDIGHETER\n");
    lines.push(skillsText.replace(/,\s*/g, "; "));

    lines.push("\nARBEIDSERFARING\n");
    experiences.forEach((exp) => {
      lines.push(`${exp.title}`);
      lines.push(`${exp.company} | ${exp.location} | ${exp.dateRange}`);
      exp.bullets.forEach((b) => lines.push(`- ${b}`));
      lines.push("");
    });

    lines.push("\nUTDANNING\n");
    education.forEach((edu) => lines.push(`${edu.degree} – ${edu.school} (${edu.years})`));

    lines.push("\nKURS & SERTIFISERINGER\n");
    lines.push(certsText.replace(/;\s*/g, "; "));

    lines.push("\nSPRÅK\n");
    lines.push(languagesText.replace(/;\s*/g, "; "));

    return lines.join("\n");
  }

  function exportHtml() {
    const html = previewRef.current?.innerHTML || "";
    const full = `<!doctype html><html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><title>CV - ${name}</title></head><body>${html}</body></html>`;
    const blob = new Blob([full], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `CV-${name.replace(/\s+/g, "-")}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 bg-white p-4 rounded-lg shadow">
          <h2 className="text-lg font-semibold mb-2">Utfyllingsskjema</h2>

          <label className="block text-sm font-medium mt-2">Navn</label>
          <input className="w-full border rounded p-2" value={name} onChange={(e) => setName(e.target.value)} />

          <label className="block text-sm font-medium mt-2">Telefon</label>
          <input className="w-full border rounded p-2" value={phone} onChange={(e) => setPhone(e.target.value)} />

          <label className="block text-sm font-medium mt-2">E-post</label>
          <input className="w-full border rounded p-2" value={email} onChange={(e) => setEmail(e.target.value)} />

          <label className="block text-sm font-medium mt-2">LinkedIn</label>
          <input className="w-full border rounded p-2" value={linkedin} onChange={(e) => setLinkedin(e.target.value)} />

          <label className="block text-sm font-medium mt-2">Lokasjon</label>
          <input className="w-full border rounded p-2" value={location} onChange={(e) => setLocation(e.target.value)} />

          <label className="block text-sm font-medium mt-2">Profesjonell profil</label>
          <textarea className="w-full border rounded p-2" rows={3} value={profile} onChange={(e) => setProfile(e.target.value)} />

          <label className="block text-sm font-medium mt-2">Nøkkelferdigheter (komma-separert)</label>
          <textarea className="w-full border rounded p-2" rows={2} value={skillsText} onChange={(e) => setSkillsText(e.target.value)} />

          <div className="mt-4">
            <h3 className="font-medium">Arbeidserfaring</h3>
            {experiences.map((exp, i) => (
              <div key={i} className="border rounded p-3 mt-2 bg-gray-50">
                <div className="flex justify-between items-start">
                  <strong>{exp.title}</strong>
                  <button onClick={() => removeExperience(i)} className="text-red-600 text-sm">Fjern</button>
                </div>
                <input className="w-full border rounded p-1 mt-2" value={exp.title} onChange={(e) => updateExperience(i, "title", e.target.value)} />
                <input className="w-full border rounded p-1 mt-2" value={exp.company} onChange={(e) => updateExperience(i, "company", e.target.value)} />
                <input className="w-full border rounded p-1 mt-2" value={exp.location} onChange={(e) => updateExperience(i, "location", e.target.value)} />
                <input className="w-full border rounded p-1 mt-2" value={exp.dateRange} onChange={(e) => updateExperience(i, "dateRange", e.target.value)} />

                <div className="mt-2">
                  <label className="text-sm font-medium">Punkter</label>
                  {exp.bullets.map((b, bi) => (
                    <div key={bi} className="flex gap-2 mt-1">
                      <input className="flex-1 border rounded p-1" value={b} onChange={(e) => updateExperienceBullet(i, bi, e.target.value)} />
                      <button onClick={() => removeBullet(i, bi)} className="text-red-600">x</button>
                    </div>
                  ))}
                  <button onClick={() => addBullet(i)} className="mt-2 text-sm text-blue-600">Legg til punkt</button>
                </div>
              </div>
            ))}
            <button onClick={addExperience} className="mt-3 w-full bg-blue-600 text-white p-2 rounded">Legg til erfaring</button>
          </div>

          <div className="mt-4">
            <h3 className="font-medium">Utdanning</h3>
            {education.map((edu, idx) => (
              <div key={idx} className="mt-2">
                <input className="w-full border rounded p-1 mt-1" value={edu.degree} onChange={(e) => setEducation(prev => prev.map((p, i) => i===idx? {...p, degree: e.target.value}: p))} />
                <input className="w-full border rounded p-1 mt-1" value={edu.school} onChange={(e) => setEducation(prev => prev.map((p, i) => i===idx? {...p, school: e.target.value}: p))} />
                <input className="w-full border rounded p-1 mt-1" value={edu.years} onChange={(e) => setEducation(prev => prev.map((p, i) => i===idx? {...p, years: e.target.value}: p))} />
              </div>
            ))}
          </div>

          <label className="block text-sm font-medium mt-3">Kurs og sertifiseringer (semikolon-separert)</label>
          <textarea className="w-full border rounded p-2" rows={2} value={certsText} onChange={(e) => setCertsText(e.target.value)} />

          <label className="block text-sm font-medium mt-2">Språk (semikolon-separert)</label>
          <input className="w-full border rounded p-2" value={languagesText} onChange={(e) => setLanguagesText(e.target.value)} />

          <div className="flex gap-2 mt-4">
            <button onClick={() => copySectionText(buildPlainTextCV())} className="flex-1 bg-green-600 text-white p-2 rounded">Kopier hele CV (tekst)</button>
            <button onClick={exportHtml} className="flex-1 bg-indigo-600 text-white p-2 rounded">Last ned HTML</button>
          </div>

          <button onClick={() => window.print()} className="mt-3 w-full bg-gray-800 text-white p-2 rounded">Skriv ut / Lagre som PDF</button>
        </div>

        <div className="md:col-span-2">
          <h2 className="text-lg font-semibold mb-2">Forhåndsvisning (ATS-vennlig)</h2>
          <div ref={previewRef} className="bg-white p-6 rounded shadow print:p-0" style={{ maxWidth: 800 }}>
            <div style={{ fontFamily: 'Arial, Helvetica, sans-serif', color: '#222', lineHeight: 1.5 }}>
              <h1 style={{ fontSize: 26, marginTop: 0 }}>{name}</h1>
              <p>{phone} | {email}</p>
              <p>{linkedin} | {location}</p>

              <hr style={{ margin: '12px 0' }} />

              <h2 style={{ fontSize: 18, marginTop: 24 }}>Profesjonell profil</h2>
              <p>{profile}</p>

              <hr style={{ margin: '12px 0' }} />

              <h2 style={{ fontSize: 18, marginTop: 24 }}>Nøkkelferdigheter</h2>
              <ul>
                {skillsText.split(/,|;|\n/).map((s, i) => s.trim()).filter(Boolean).map((s, i) => <li key={i}>{s}</li>)}
              </ul>

              <hr style={{ margin: '12px 0' }} />

              <h2 style={{ fontSize: 18, marginTop: 24 }}>Arbeidserfaring</h2>
              {experiences.map((exp, i) => (
                <div key={i}>
                  <p style={{ fontWeight: 600 }}>{exp.title}</p>
                  <p style={{ fontStyle: 'italic', color: '#444' }}>{exp.company} | {exp.location} | {exp.dateRange}</p>
                  <ul>
                    {exp.bullets.map((b, bi) => <li key={bi}>{b}</li>)}
                  </ul>
                </div>
              ))}

              <hr style={{ margin: '12px 0' }} />

              <h2 style={{ fontSize: 18, marginTop: 24 }}>Utdanning</h2>
              {education.map((edu, i) => (
                <p key={i}><strong>{edu.degree}</strong> – {edu.school} ({edu.years})</p>
              ))}

              <hr style={{ margin: '12px 0' }} />

              <h2 style={{ fontSize: 18, marginTop: 24 }}>Kurs og sertifiseringer</h2>
              <p>{certsText.replace(/;\s*/g, '; ')}</p>

              <hr style={{ margin: '12px 0' }} />

              <h2 style={{ fontSize: 18, marginTop: 24 }}>Språk</h2>
              <p>{languagesText.replace(/;\s*/g, '; ')}</p>
            </div>
          </div>

          <div className="mt-4 flex gap-2">
            <button onClick={() => copySectionText(buildPlainTextCV())} className="bg-green-600 text-white p-2 rounded">Kopier som ren tekst</button>
            <button onClick={() => {
              // Copy only experience section
              const text = experiences.map(exp => `${exp.title}\n${exp.company} | ${exp.location} | ${exp.dateRange}\n${exp.bullets.map(b=>'- '+b).join('\n')}`).join('\n\n');
              copySectionText(text);
            }} className="bg-yellow-600 text-white p-2 rounded">Kopier erfaringer</button>
            <button onClick={() => {
              const skills = skillsText.split(/,|;|\n/).map(s=>s.trim()).filter(Boolean).join('\n');
              copySectionText(skills);
            }} className="bg-blue-600 text-white p-2 rounded">Kopier ferdigheter</button>
          </div>

        </div>
      </div>

      <p className="text-xs text-gray-500 mt-6">Tips: Bruk &quot;Skriv ut / Lagre som PDF&quot; og velg &quot;Lagre som PDF&quot; i dialogen for å få en ren, ATS-vennlig PDF. For å lime inn i rekrutteringsportaler — bruk knappen "Kopier som ren tekst" og lim inn i feltene Work Experience / Skills osv.</p>
    </div>
  );
}
