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
      account_suspensions: {
        Row: {
          lifted_at: string | null
          reason: string
          suspended_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          lifted_at?: string | null
          reason: string
          suspended_at?: string
          user_id: string
        }
        Update: {
          lifted_at?: string | null
          reason?: string
          suspended_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_suspensions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_presence: {
        Row: {
          last_seen_at: string
          user_id: string
        }
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
      api_key_usage: {
        Row: {
          code: string
          created_at: string
          duration_ms: number
          id: number
          key_id: string
          result_count: number
          search_type: string | null
          status: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          duration_ms?: number
          id?: never
          key_id: string
          result_count?: number
          search_type?: string | null
          status: number
        }
        Update: {
          code?: string
          created_at?: string
          duration_ms?: number
          id?: never
          key_id?: string
          result_count?: number
          search_type?: string | null
          status?: number
        }
        Relationships: [
          {
            foreignKeyName: "api_key_usage_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      api_keys: {
        Row: {
          active: boolean
          allowed_ips: string[] | null
          allowed_types: string[] | null
          created_at: string
          credits: number
          daily_credits: number
          expires_at: string | null
          id: string
          key_hash: string
          key_prefix: string
          last_reset: string
          last_used_at: string | null
          name: string
          note: string | null
          rate_per_minute: number
          total_calls: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          allowed_ips?: string[] | null
          allowed_types?: string[] | null
          created_at?: string
          credits?: number
          daily_credits?: number
          expires_at?: string | null
          id?: string
          key_hash: string
          key_prefix: string
          last_reset?: string
          last_used_at?: string | null
          name: string
          note?: string | null
          rate_per_minute?: number
          total_calls?: number
        }
        Update: {
          active?: boolean
          allowed_ips?: string[] | null
          allowed_types?: string[] | null
          created_at?: string
          credits?: number
          daily_credits?: number
          expires_at?: string | null
          id?: string
          key_hash?: string
          key_prefix?: string
          last_reset?: string
          last_used_at?: string | null
          name?: string
          note?: string | null
          rate_per_minute?: number
          total_calls?: number
        }
        Relationships: []
      }
      credit_gifts: {
        Row: {
          admin_id: string
          amount: number
          created_at: string
          id: string
          reason: string
          recipient_id: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          amount: number
          created_at?: string
          id: string
          reason: string
          recipient_id: string
        }
        Update: {
          admin_id?: string
          amount?: number
          created_at?: string
          id?: string
          reason?: string
          recipient_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_gifts_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_credit_bonus: {
        Row: {
          last_bonus_day: string
          user_id: string
        }
        ComputedFields: never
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
        ComputedFields: never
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
      discord_footprint_cache: {
        Row: {
          discord_id: string
          fetched_at: string
          payload: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          discord_id: string
          fetched_at?: string
          payload: NonNullable<Json>
          user_id: string
        }
        Update: {
          discord_id?: string
          fetched_at?: string
          payload?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "discord_footprint_cache_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      discord_link_rewards: {
        Row: {
          claimed_at: string
          discord_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          discord_id: string
          user_id: string
        }
        Update: {
          claimed_at?: string
          discord_id?: string
          user_id?: string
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
        ComputedFields: never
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
        ComputedFields: never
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
      member_integrations: {
        Row: {
          discord_id: string | null
          discord_name: string | null
          discord_reward_claimed: boolean
          notify_credits: boolean
          notify_modules: boolean
          telegram_id: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          discord_id?: string | null
          discord_name?: string | null
          discord_reward_claimed?: boolean
          notify_credits?: boolean
          notify_modules?: boolean
          telegram_id?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          discord_id?: string | null
          discord_name?: string | null
          discord_reward_claimed?: boolean
          notify_credits?: boolean
          notify_modules?: boolean
          telegram_id?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_integrations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      member_link_requests: {
        Row: {
          callback_url: string | null
          created_at: string
          expires_at: string
          kind: string
          token_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          callback_url?: string | null
          created_at?: string
          expires_at: string
          kind: string
          token_hash: string
          user_id: string
        }
        Update: {
          callback_url?: string | null
          created_at?: string
          expires_at?: string
          kind?: string
          token_hash?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_link_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      member_notification_queue: {
        Row: {
          attempts: number
          claimed_at: string | null
          created_at: string
          event_key: string
          id: string
          kind: string
          message: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          claimed_at?: string | null
          created_at?: string
          event_key: string
          id?: string
          kind: string
          message: string
          status?: string
          user_id: string
        }
        Update: {
          attempts?: number
          claimed_at?: string | null
          created_at?: string
          event_key?: string
          id?: string
          kind?: string
          message?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_notification_queue_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      member_reviews: {
        Row: {
          comment: string
          created_at: string
          id: string
          is_approved: boolean
          rating: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment: string
          created_at?: string
          id?: string
          is_approved?: boolean
          rating: number
          updated_at?: string
          user_id: string
        }
        Update: {
          comment?: string
          created_at?: string
          id?: string
          is_approved?: boolean
          rating?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      own_address_checks: {
        Row: {
          address_hash: string
          last_checked_at: string
        }
        ComputedFields: never
        Insert: {
          address_hash: string
          last_checked_at?: string
        }
        Update: {
          address_hash?: string
          last_checked_at?: string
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
          provider_payment_url: string | null
          provider_track_id: string | null
          reference_code: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          txid: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string
          amount_eur: number
          created_at?: string
          credits: number
          id?: string
          method: string
          pack_name: string
          provider_payment_url?: string | null
          provider_track_id?: string | null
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
          provider_payment_url?: string | null
          provider_track_id?: string | null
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
          payload: NonNullable<Json>
          query: string
          result_count: number
          search_type: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notes?: string | null
          payload?: NonNullable<Json>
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
          payload?: NonNullable<Json>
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
        ComputedFields: never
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
      self_check_usage: {
        Row: {
          last_checked_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          last_checked_at?: string
          user_id: string
        }
        Update: {
          last_checked_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "self_check_usage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
      support_messages: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          is_admin: boolean
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          is_admin?: boolean
          ticket_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          is_admin?: boolean
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          category: string
          created_at: string
          id: string
          status: string
          subject: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          id?: string
          status?: string
          subject: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          status?: string
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_user_id_fkey"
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
      admin_set_account_suspension: {
        Args: {
          _actor: string
          _banned: boolean
          _reason?: string
          _user_id: string
        }
        Returns: undefined
      }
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
      api_key_add_credits: {
        Args: { _amount: number; _id: string }
        Returns: number
      }
      api_key_consume: { Args: { _hash: string }; Returns: number }
      api_key_log_usage: {
        Args: {
          _code: string
          _count: number
          _key_id: string
          _ms: number
          _status: number
          _type: string
        }
        Returns: undefined
      }
      api_key_peek: { Args: { _hash: string }; Returns: Json }
      api_key_refund: { Args: { _hash: string }; Returns: number }
      api_key_usage_summary: { Args: { _key_id: string }; Returns: Json }
      approve_payment_order: {
        Args: { _admin_id: string; _note?: string; _order_id: string }
        Returns: {
          credits_added: number
          user_id: string
        }[]
      }
      claim_daily_streak: {
        Args: Record<PropertyKey, never>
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
      claim_member_notifications: {
        Args: { _limit?: number }
        Returns: {
          attempts: number
          claimed_at: string | null
          created_at: string
          event_key: string
          id: string
          kind: string
          message: string
          status: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "member_notification_queue"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_referral: {
        Args: { _code: string; _referred_id: string }
        Returns: boolean
      }
      complete_discord_link: {
        Args: {
          _discord: string
          _member: boolean
          _name: string
          _user: string
        }
        Returns: number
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
      consume_telegram_link: {
        Args: { _hash: string; _telegram: number }
        Returns: boolean
      }
      create_support_ticket: {
        Args: { _body: string; _category: string; _subject: string }
        Returns: string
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
      grant_credit_gift: {
        Args: {
          _admin: string
          _amount: number
          _id: string
          _reason: string
          _recipient: string
        }
        Returns: boolean
      }
      grant_daily_five_credit_bonus: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      plan_daily_credits: { Args: { _plan: string }; Returns: number }
      public_admin_status: { Args: Record<PropertyKey, never>; Returns: Json }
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
      public_member_reviews: { Args: { _limit?: number }; Returns: Json }
      public_platform_stats: { Args: Record<PropertyKey, never>; Returns: Json }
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
      reply_support_ticket: {
        Args: { _body: string; _close?: boolean; _ticket: string }
        Returns: undefined
      }
      reserve_own_address_check: { Args: { _hash: string }; Returns: boolean }
      reserve_self_check: { Args: { _user: string }; Returns: boolean }
      save_notification_preferences: {
        Args: { _credits: boolean; _disconnect?: boolean; _modules: boolean }
        Returns: undefined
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
