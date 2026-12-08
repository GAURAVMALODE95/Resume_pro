import PizZip from "pizzip";

function getNonEmptyTextNodes(xmlDoc) {
  return Array.from(xmlDoc.getElementsByTagName("*")).filter(
    (n) =>
      n.localName === "t" &&
      n.textContent !== null &&
      n.textContent.length > 0
  );
}

function getTextNodesInParagraph(paragraph) {
  return Array.from(paragraph.getElementsByTagName("*")).filter(
    (n) => n.localName === "t"
  );
}

function findParagraphParent(tNode) {
  let el = tNode.parentNode;
  while (el) {
    if (el.localName === "p") return el;
    el = el.parentNode;
  }
  return null;
}

function preserveSpaceIfNeeded(tNode, text) {
  if (text !== text.trim()) {
    tNode.setAttribute("xml:space", "preserve");
  }
}

function applyTextToRuns(tNodes, indices, newText) {
  if (!indices || indices.length === 0) return;
  if (indices[0] == null || indices[0] >= tNodes.length) return;

  if (indices.length === 1) {
    tNodes[indices[0]].textContent = newText;
    preserveSpaceIfNeeded(tNodes[indices[0]], newText);
    return;
  }

  const firstRunText = tNodes[indices[0]].textContent || "";

  if (firstRunText.length > 0 && newText.startsWith(firstRunText)) {
    const remainder = newText.slice(firstRunText.length);
    if (indices[1] != null && indices[1] < tNodes.length) {
      tNodes[indices[1]].textContent = remainder;
      preserveSpaceIfNeeded(tNodes[indices[1]], remainder);
    }
    for (let i = 2; i < indices.length; i++) {
      const idx = indices[i];
      if (idx != null && idx < tNodes.length) tNodes[idx].textContent = "";
    }
  } else {
    tNodes[indices[0]].textContent = newText;
    preserveSpaceIfNeeded(tNodes[indices[0]], newText);
    for (let i = 1; i < indices.length; i++) {
      const idx = indices[i];
      if (idx != null && idx < tNodes.length) tNodes[idx].textContent = "";
    }
  }
}

function serializeDocumentXml(xmlDoc, originalXmlText) {
  let out = new XMLSerializer().serializeToString(xmlDoc);
  const decl = originalXmlText.match(/^<\?xml[^?]*\?>/);
  if (decl && !out.startsWith("<?xml")) {
    out = decl[0] + out;
  }
  return out;
}

export function applyAcceptedChanges(originalBytes, changes, decisions) {
  const zip = new PizZip(originalBytes);
  const docXml = zip.file("word/document.xml");
  if (!docXml) throw new Error("Invalid DOCX: missing word/document.xml");

  const originalXmlText = docXml.asText();
  const xmlDoc = new DOMParser().parseFromString(originalXmlText, "text/xml");
  const tNodes = getNonEmptyTextNodes(xmlDoc);

  for (const change of changes) {
    if (decisions[change.index] !== "accepted") continue;

    const indices = Array.isArray(change.all_indices)
      ? change.all_indices
      : [change.index];
    if (!indices.length || indices[0] >= tNodes.length) continue;

    const anchor = tNodes[indices[0]];
    const suggested = change.suggested || "";

    const paragraph = findParagraphParent(anchor);
    if (paragraph) {
      const allT = getTextNodesInParagraph(paragraph);
      for (let i = 0; i < allT.length; i++) {
        if (allT[i] !== anchor) allT[i].textContent = "";
      }
    }

    applyTextToRuns(tNodes, indices, suggested);
  }

  zip.file("word/document.xml", serializeDocumentXml(xmlDoc, originalXmlText));
  return zip.generate({ type: "arraybuffer" });
}
