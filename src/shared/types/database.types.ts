// PROVISÓRIO — escrito à mão a partir de supabase/migrations, no formato que
// `supabase gen types typescript` produz. Será SUBSTITUÍDO pelo arquivo gerado assim que o
// projeto Supabase existir (etapa que exige aprovação). Ao mudar o schema antes disso, atualizar
// este arquivo junto com a migração.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      audit_log: {
        Row: {
          id: number;
          user_id: string;
          table_name: string;
          record_id: string;
          action: "INSERT" | "UPDATE" | "DELETE";
          old_data: Json | null;
          new_data: Json | null;
          changed_by: string | null;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          display_name: string | null;
          default_currency: string;
          created_at: string;
          updated_at: string;
        };
        Insert: never;
        Update: {
          display_name?: string | null;
          default_currency?: string;
        };
        Relationships: [];
      };
      categories: {
        Row: {
          id: string;
          user_id: string;
          kind: "income" | "expense";
          name: string;
          icon: string;
          sort_order: number;
          archived_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          kind: "income" | "expense";
          name: string;
          icon?: string;
          sort_order?: number;
          archived_at?: string | null;
        };
        Update: {
          name?: string;
          icon?: string;
          sort_order?: number;
          archived_at?: string | null;
        };
        Relationships: [];
      };
      transactions: {
        Row: {
          id: string;
          user_id: string;
          kind: "income" | "expense";
          /** Centavos (bigint; o PostgREST devolve como número JSON). Converter com toCents. */
          amount: number;
          currency: string;
          /** Opcional: null quando não informada. */
          description: string | null;
          category_id: string;
          /** YYYY-MM-DD. Converter com toIsoDate. */
          occurred_on: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          kind: "income" | "expense";
          amount: number;
          currency?: string;
          description?: string | null;
          category_id: string;
          occurred_on: string;
        };
        Update: {
          kind?: "income" | "expense";
          amount?: number;
          description?: string | null;
          category_id?: string;
          occurred_on?: string;
        };
        Relationships: [
          {
            foreignKeyName: "transactions_category_fkey";
            columns: ["category_id", "user_id", "kind"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id", "user_id", "kind"];
          },
        ];
      };
      budgets: {
        Row: {
          id: string;
          user_id: string;
          category_id: string;
          category_kind: "expense";
          /** Centavos; null = sem limite a partir de starts_month. */
          amount: number | null;
          /** YYYY-MM. */
          starts_month: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          category_id: string;
          category_kind?: "expense";
          amount: number | null;
          starts_month: string;
        };
        Update: {
          amount?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "budgets_category_fkey";
            columns: ["category_id", "user_id", "category_kind"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id", "user_id", "kind"];
          },
        ];
      };
    };
    Views: {
      monthly_category_totals: {
        Row: {
          user_id: string;
          /** YYYY-MM. */
          month: string;
          kind: "income" | "expense";
          category_id: string;
          /** Centavos. */
          total: number;
          transaction_count: number;
        };
        Relationships: [];
      };
    };
    Functions: {
      filtered_transactions: {
        Args: {
          p_from: string;
          p_to: string;
          p_kind?: string | null;
          p_category_id?: string | null;
          p_search?: string | null;
        };
        Returns: Database["public"]["Tables"]["transactions"]["Row"][];
      };
      transaction_totals: {
        Args: {
          p_from: string;
          p_to: string;
          p_kind?: string | null;
          p_category_id?: string | null;
          p_search?: string | null;
        };
        Returns: { kind: string; total: number; transaction_count: number }[];
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
