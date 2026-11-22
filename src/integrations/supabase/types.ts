export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      admin_presence: {
        Row: {
          last_seen_at: string
          user_id: string
        }
        Insert: {
          last_seen_at?: string
          user_id: string
        }
        Update: {
          last_seen_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_presence_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          cta_label: string | null
          cta_url: string | null
          id: string
          message: string
          title: string
          variant: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          cta_label?: string | null
          cta_url?: string | null
          id?: string
          message: string
          title: string
          variant?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          cta_label?: string | null
          cta_url?: string | null
          id?: string
          message?: string
          title?: string
          variant?: string
        }
        Relationships: []
      }
      api_connectors: {
        Row: {
          active: boolean
          api_key: string | null
          body_template: string | null
          category: string
          created_at: string
          id: string
          key_location: string
          key_param: string
          last_called_at: string | null
          last_status: string | null
          method: string
          name: string
          results_path: string | null
          updated_at: string
          url_template: string
        }
        Insert: {
          active?: boolean
          api_key?: string | null
          body_template?: string | null
          category: string
          created_at?: string
          id?: string
          key_location?: string
          key_param?: string
          last_called_at?: string | null
          last_status?: string | null
          method?: string
          name: string
          results_path?: string | null
          updated_at?: string
          url_template: string
        }
        Update: {
          active?: boolean
          api_key?: string | null
          body_template?: string | null
          category?: string
          created_at?: string
          id?: string
          key_location?: string
          key_param?: string
          last_called_at?: string | null
          last_status?: string | null
          method?: string
          name?: string
          results_path?: string | null
          updated_at?: string
          url_template?: string
        }
        Relationships: []
      }
      api_keys: {
        Row: {
          active: boolean
          created_at: string
          credits: number
          daily_credits: number
          id: string
          key_hash: string
          key_prefix: string
          last_reset: string
          last_used_at: string | null
          name: string
          total_calls: number
        }
        Insert: {
          active?: boolean
          created_at?: string
          credits?: number
          daily_credits?: number
          id?: string
          key_hash: string
          key_prefix: string
          last_reset?: string
          last_used_at?: string | null
          name: string
          total_calls?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          credits?: number
          daily_credits?: number
          id?: string
          key_hash?: string
          key_prefix?: string
          last_reset?: string
          last_used_at?: string | null
          name?: string
          total_calls?: number
        }
        Relationships: []
      }
      daily_credit_bonus: {
        Row: {
          last_bonus_day: string
          user_id: string
        }
        Insert: {
          last_bonus_day: string
          user_id: string
        }
        Update: {
          last_bonus_day?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_credit_bonus_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      data_sources: {
        Row: {
          active: boolean
          category: string
          created_at: string
          description: string | null
          entries_count: number
          id: string
          name: string
        }
        Insert: {
          active?: boolean
          category: string
          created_at?: string
          description?: string | null
          entries_count?: number
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          category?: string
          created_at?: string
          description?: string | null
          entries_count?: number
          id?: string
          name?: string
        }
        Relationships: []
      }
      discord_new_account_alerts: {
        Row: {
          account_age_hours: number
          account_created_at: string
          created_at: string
          discord_user_id: string
          display_name: string
          guild_id: string
          id: string
          joined_at: string
          notified_discord: boolean
          notified_telegram: boolean
          username: string
        }
        Insert: {
          account_age_hours: number
          account_created_at: string
          created_at?: string
          discord_user_id: string
          display_name?: string
          guild_id: string
          id?: string
          joined_at: string
          notified_discord?: boolean
          notified_telegram?: boolean
          username: string
        }
        Update: {
          account_age_hours?: number
          account_created_at?: string
          created_at?: string
          discord_user_id?: string
          display_name?: string
          guild_id?: string
          id?: string
          joined_at?: string
          notified_discord?: boolean
          notified_telegram?: boolean
          username?: string
        }
        Relationships: []
      }
      login_attempts: {
        Row: {
          created_at: string
          id: string
          identifier: string
          success: boolean
        }
        Insert: {
          created_at?: string
          id?: string
          identifier: string
          success?: boolean
        }
        Update: {
          created_at?: string
          id?: string
          identifier?: string
          success?: boolean
        }
        Relationships: []
      }
      payment_orders: {
        Row: {
          admin_note: string
          amount_eur: number
          created_at: string
          credits: number
          id: string
          method: string
          pack_name: string
          reference_code: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          txid: string
          user_id: string
        }
        Insert: {
          admin_note?: string
          amount_eur: number
          created_at?: string
          credits: number
          id?: string
          method: string
          pack_name: string
          reference_code: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          txid?: string
          user_id: string
        }
        Update: {
          admin_note?: string
          amount_eur?: number
          created_at?: string
          credits?: number
          id?: string
          method?: string
          pack_name?: string
          reference_code?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          txid?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_settings: {
        Row: {
          alert_on_module_down: boolean
          alert_on_order: boolean
          alert_on_signup: boolean
          card_url: string
          discord_guard_channel_id: string
          discord_guard_enabled: boolean
          discord_guard_last_check_at: string | null
          discord_guard_last_error: string
          discord_guard_min_age_days: number
          id: number
          last_down_modules: string[]
          ltc_address: string
          ltc_discount_pct: number
          paypal_url: string
          updated_at: string
        }
        Insert: {
          alert_on_module_down?: boolean
          alert_on_order?: boolean
          alert_on_signup?: boolean
          card_url?: string
          discord_guard_channel_id?: string
          discord_guard_enabled?: boolean
          discord_guard_last_check_at?: string | null
          discord_guard_last_error?: string
          discord_guard_min_age_days?: number
          id?: number
          last_down_modules?: string[]
          ltc_address?: string
          ltc_discount_pct?: number
          paypal_url?: string
          updated_at?: string
        }
        Update: {
          alert_on_module_down?: boolean
          alert_on_order?: boolean
          alert_on_signup?: boolean
          card_url?: string
          discord_guard_channel_id?: string
          discord_guard_enabled?: boolean
          discord_guard_last_check_at?: string | null
          discord_guard_last_error?: string
          discord_guard_min_age_days?: number
          id?: number
          last_down_modules?: string[]
          ltc_address?: string
          ltc_discount_pct?: number
          paypal_url?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          banned: boolean
          created_at: string
          credits: number
          daily_limit: number
          display_name: string | null
          email: string | null
          id: string
          last_credit_reset: string
          plan: string
          referral_code: string | null
          updated_at: string
          username: string | null
        }
        Insert: {
          banned?: boolean
          created_at?: string
          credits?: number
          daily_limit?: number
          display_name?: string | null
          email?: string | null
          id: string
          last_credit_reset?: string
          plan?: string
          referral_code?: string | null
          updated_at?: string
          username?: string | null
        }
        Update: {
          banned?: boolean
          created_at?: string
          credits?: number
          daily_limit?: number
          display_name?: string | null
          email?: string | null
          id?: string
          last_credit_reset?: string
          plan?: string
          referral_code?: string | null
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      referrals: {
        Row: {
          created_at: string
          id: string
          referred_bonus: number
          referred_id: string
          referrer_bonus: number
          referrer_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          referred_bonus?: number
          referred_id: string
          referrer_bonus?: number
          referrer_id: string
        }
        Update: {
          created_at?: string
          id?: string
          referred_bonus?: number
          referred_id?: string
          referrer_bonus?: number
          referrer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referrals_referred_id_fkey"
            columns: ["referred_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_dossiers: {
        Row: {
          created_at: string
          id: string
          notes: string | null
          payload: Json
          query: string
          result_count: number
          search_type: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          notes?: string | null
          payload?: Json
          query: string
          result_count?: number
          search_type: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          notes?: string | null
          payload?: Json
          query?: string
          result_count?: number
          search_type?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      search_logs: {
        Row: {
          created_at: string
          credits_used: number
          id: string
          query: string
          result_count: number
          search_type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          credits_used?: number
          id?: string
          query: string
          result_count?: number
          search_type: string
          user_id: string
        }
        Update: {
          created_at?: string
          credits_used?: number
          id?: string
          query?: string
          result_count?: number
          search_type?: string
          user_id?: string
        }
        Relationships: []
      }
      signup_attempts: {
        Row: {
          blocked: boolean
          created_at: string
          email_domain: string
          id: string
          ip_hash: string
          reason: string | null
        }
        Insert: {
          blocked?: boolean
          created_at?: string
          email_domain: string
          id?: string
          ip_hash: string
          reason?: string | null
        }
        Update: {
          blocked?: boolean
          created_at?: string
          email_domain?: string
          id?: string
          ip_hash?: string
          reason?: string | null
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          id: number
          maintenance_active: boolean
          maintenance_message: string
          maintenance_started_at: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          id?: number
          maintenance_active?: boolean
          maintenance_message?: string
          maintenance_started_at?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: number
          maintenance_active?: boolean
          maintenance_message?: string
          maintenance_started_at?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      site_visits: {
        Row: {
          country: string | null
          created_at: string
          device: string | null
          id: string
          path: string
          referrer: string | null
          session_id: string | null
          user_id: string | null
          visitor_id: string
        }
        Insert: {
          country?: string | null
          created_at?: string
          device?: string | null
          id?: string
          path: string
          referrer?: string | null
          session_id?: string | null
          user_id?: string | null
          visitor_id: string
        }
        Update: {
          country?: string | null
          created_at?: string
          device?: string | null
          id?: string
          path?: string
          referrer?: string | null
          session_id?: string | null
          user_id?: string | null
          visitor_id?: string
        }
        Relationships: []
      }
      stripe_credit_fulfillments: {
        Row: {
          amount_eur: number
          created_at: string
          credits: number
          environment: string
          id: string
          pack_id: string
          pack_name: string
          stripe_session_id: string
          user_id: string
        }
        Insert: {
          amount_eur: number
          created_at?: string
          credits: number
          environment?: string
          id?: string
          pack_id: string
          pack_name: string
          stripe_session_id: string
          user_id: string
        }
        Update: {
          amount_eur?: number
          created_at?: string
          credits?: number
          environment?: string
          id?: string
          pack_id?: string
          pack_name?: string
          stripe_session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stripe_credit_fulfillments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_search_logs: {
        Row: {
          created_at: string
          id: string
          query: string
          result_count: number
          search_type: string
          telegram_id: number
        }
        Insert: {
          created_at?: string
          id?: string
          query: string
          result_count?: number
          search_type: string
          telegram_id: number
        }
        Update: {
          created_at?: string
          id?: string
          query?: string
          result_count?: number
          search_type?: string
          telegram_id?: number
        }
        Relationships: []
      }
      telegram_updates: {
        Row: {
          created_at: string
          update_id: number
        }
        Insert: {
          created_at?: string
          update_id: number
        }
        Update: {
          created_at?: string
          update_id?: number
        }
        Relationships: []
      }
      telegram_users: {
        Row: {
          banned: boolean
          created_at: string
          credits: number
          daily_credits: number
          first_name: string | null
          is_admin: boolean
          language: string
          last_reset: string
          last_seen_at: string
          pending_type: string | null
          telegram_id: number
          total_searches: number
          username: string | null
        }
        Insert: {
          banned?: boolean
          created_at?: string
          credits?: number
          daily_credits?: number
          first_name?: string | null
          is_admin?: boolean
          language?: string
          last_reset?: string
          last_seen_at?: string
          pending_type?: string | null
          telegram_id: number
          total_searches?: number
          username?: string | null
        }
        Update: {
          banned?: boolean
          created_at?: string
          credits?: number
          daily_credits?: number
          first_name?: string | null
          is_admin?: boolean
          language?: string
          last_reset?: string
          last_seen_at?: string
          pending_type?: string | null
          telegram_id?: number
          total_searches?: number
          username?: string | null
        }
        Relationships: []
      }
      user_loyalty: {
        Row: {
          best_streak: number
          current_streak: number
          favorite_modules: string[]
          last_checkin_day: string | null
          total_streak_bonus: number
          updated_at: string
          user_id: string
        }
        Insert: {
          best_streak?: number
          current_streak?: number
          favorite_modules?: string[]
          last_checkin_day?: string | null
          total_streak_bonus?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          best_streak?: number
          current_streak?: number
          favorite_modules?: string[]
          last_checkin_day?: string | null
          total_streak_bonus?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_loyalty_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_update_profile: {
        Args: {
          _banned?: boolean
          _credits?: number
          _daily_limit?: number
          _plan?: string
          _user_id: string
        }
        Returns: undefined
      }
      api_key_consume: { Args: { _hash: string }; Returns: number }
      approve_payment_order: {
        Args: { _admin_id: string; _note?: string; _order_id: string }
        Returns: {
          credits_added: number
          user_id: string
        }[]
      }
      claim_daily_streak: {
        Args: never
        Returns: {
          already_claimed: boolean
          best_streak: number
          bonus_awarded: number
          checkin_day: string
          credits_after: number
          current_streak: number
          total_streak_bonus: number
        }[]
      }
      claim_referral: {
        Args: { _code: string; _referred_id: string }
        Returns: boolean
      }
      consume_lookup_credit: {
        Args: {
          _query: string
          _result_count: number
          _search_type: string
          _user_id: string
        }
        Returns: {
          credits_left: number
          daily_left: number
          daily_limit: number
        }[]
      }
      fulfill_stripe_credit_order: {
        Args: {
          _amount_eur: number
          _credits: number
          _environment?: string
          _pack_id: string
          _pack_name: string
          _session_id: string
          _user_id: string
        }
        Returns: boolean
      }
      grant_daily_five_credit_bonus: { Args: never; Returns: number }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      plan_daily_credits: { Args: { _plan: string }; Returns: number }
      public_admin_status: { Args: never; Returns: Json }
      public_announcements_feed: {
        Args: { _limit?: number }
        Returns: {
          active: boolean
          created_at: string
          cta_label: string
          cta_url: string
          id: string
          message: string
          title: string
          variant: string
        }[]
      }
      public_weekly_leaderboard: {
        Args: { _limit?: number }
        Returns: {
          best_streak: number
          handle: string
          rank: number
          total_searches: number
          weekly_searches: number
        }[]
      }
      refresh_daily_credits: {
        Args: { _user_id: string }
        Returns: {
          credits: number
          daily_limit: number
          plan: string
          reset: boolean
        }[]
      }
      register_login_attempt: {
        Args: { _identifier: string; _success: boolean }
        Returns: {
          blocked: boolean
          remaining: number
          retry_after_seconds: number
        }[]
      }
      set_favorite_modules: { Args: { _modules: string[] }; Returns: string[] }
      tg_consume_credit: { Args: { _tid: number }; Returns: number }
    }
    Enums: {
      app_role: "admin" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
