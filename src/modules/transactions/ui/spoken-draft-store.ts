"use client";

// Leva o rascunho da voz do botão (em qualquer tela) até o formulário de /movimentacoes/nova.
// Fica no sessionStorage da aba (nunca na URL: a frase tem valores e não deve ir para histórico
// nem para logs de requisição) e avisa quem já está com o formulário aberto.
import { useSyncExternalStore } from "react";

import type { SpokenDraft, SpokenDraftFields } from "../domain/spoken-draft";

const STORAGE_KEY = "mf-rascunho-voz";
const CHANGE_EVENT = "mf:rascunho-voz";

let cachedRaw: string | null = null;
let cachedDraft: SpokenDraft | null = null;

function read(): SpokenDraft | null {
  let raw: string | null = null;
  try {
    raw = sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
  if (raw === cachedRaw) return cachedDraft;
  cachedRaw = raw;
  try {
    cachedDraft = raw ? (JSON.parse(raw) as SpokenDraft) : null;
  } catch {
    cachedDraft = null;
  }
  return cachedDraft;
}

function write(value: SpokenDraft | null) {
  try {
    if (value) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Armazenamento indisponível (modo privado restrito): o rascunho simplesmente não chega.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function saveSpokenDraft(fields: SpokenDraftFields): void {
  write({ ...fields, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}` });
}

export function clearSpokenDraft(): void {
  write(null);
}

/**
 * Depois de salvar: o rascunho sai da tela, mas o formulário não recomeça (mantém a mensagem
 * de sucesso e o tipo e a data para o próximo lançamento).
 */
export function markSpokenDraftSaved(): void {
  const current = read();
  if (current) write({ ...current, saved: true });
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}

/** Rascunho atual (null no servidor e quando não há). */
export function useSpokenDraft(): SpokenDraft | null {
  return useSyncExternalStore(subscribe, read, () => null);
}
