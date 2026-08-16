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
      heat_check_events: {
        Row: {
          active_until: string
          created_at: string
          id: string
          player_id: string
          reason: string
          stat_line: Json | null
        }
        Insert: {
          active_until: string
          created_at?: string
          id?: string
          player_id: string
          reason: string
          stat_line?: Json | null
        }
        Update: {
          active_until?: string
          created_at?: string
          id?: string
          player_id?: string
          reason?: string
          stat_line?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "heat_check_events_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      league_members: {
        Row: {
          joined_at: string
          league_id: string
          user_id: string
        }
        Insert: {
          joined_at?: string
          league_id: string
          user_id: string
        }
        Update: {
          joined_at?: string
          league_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_members_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      league_messages: {
        Row: {
          body: string | null
          created_at: string
          id: string
          kind: string
          league_id: string
          meta: Json
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          league_id: string
          meta?: Json
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          league_id?: string
          meta?: Json
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_messages_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      leagues: {
        Row: {
          banner_url: string | null
          code: string
          created_at: string
          creator_id: string
          id: string
          name: string
        }
        Insert: {
          banner_url?: string | null
          code: string
          created_at?: string
          creator_id: string
          id?: string
          name: string
        }
        Update: {
          banner_url?: string | null
          code?: string
          created_at?: string
          creator_id?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "leagues_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_completions: {
        Row: {
          completed_at: string
          id: string
          lesson_id: string
          user_id: string
        }
        Insert: {
          completed_at?: string
          id?: string
          lesson_id: string
          user_id: string
        }
        Update: {
          completed_at?: string
          id?: string
          lesson_id?: string
          user_id?: string
        }
        Relationships: []
      }
      market_shocks: {
        Row: {
          applied: boolean
          created_at: string
          decay_days: number
          headline: string | null
          id: string
          magnitude: number
          player_id: string
          shock_type: string
          source_url: string | null
        }
        Insert: {
          applied?: boolean
          created_at?: string
          decay_days?: number
          headline?: string | null
          id?: string
          magnitude: number
          player_id: string
          shock_type: string
          source_url?: string | null
        }
        Update: {
          applied?: boolean
          created_at?: string
          decay_days?: number
          headline?: string | null
          id?: string
          magnitude?: number
          player_id?: string
          shock_type?: string
          source_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "market_shocks_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      message_reports: {
        Row: {
          created_at: string
          id: string
          message_id: string
          reason: string | null
          reporter_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message_id: string
          reason?: string | null
          reporter_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message_id?: string
          reason?: string | null
          reporter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reports_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "league_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      net_worth_history: {
        Row: {
          id: number
          net_worth: number
          recorded_at: string
          user_id: string
        }
        Insert: {
          id?: number
          net_worth: number
          recorded_at?: string
          user_id: string
        }
        Update: {
          id?: number
          net_worth?: number
          recorded_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "net_worth_history_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pending_orders: {
        Row: {
          collateral_locked: number | null
          created_at: string
          expires_at: string | null
          fill_price: number | null
          filled_at: string | null
          id: string
          kind: Database["public"]["Enums"]["order_kind"]
          limit_price: number | null
          player_id: string
          shares: number
          status: Database["public"]["Enums"]["order_status"]
          time_in_force: Database["public"]["Enums"]["order_tif"]
          trigger_price: number
          updated_at: string
          user_id: string
        }
        Insert: {
          collateral_locked?: number | null
          created_at?: string
          expires_at?: string | null
          fill_price?: number | null
          filled_at?: string | null
          id?: string
          kind: Database["public"]["Enums"]["order_kind"]
          limit_price?: number | null
          player_id: string
          shares: number
          status?: Database["public"]["Enums"]["order_status"]
          time_in_force?: Database["public"]["Enums"]["order_tif"]
          trigger_price: number
          updated_at?: string
          user_id: string
        }
        Update: {
          collateral_locked?: number | null
          created_at?: string
          expires_at?: string | null
          fill_price?: number | null
          filled_at?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["order_kind"]
          limit_price?: number | null
          player_id?: string
          shares?: number
          status?: Database["public"]["Enums"]["order_status"]
          time_in_force?: Database["public"]["Enums"]["order_tif"]
          trigger_price?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pending_orders_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      player_stats: {
        Row: {
          assists_per_game: number | null
          blocks_per_game: number | null
          bpm: number | null
          fair_value: number | null
          games_played: number | null
          id: string
          minutes_per_game: number | null
          player_id: string
          points_per_game: number | null
          rebounds_per_game: number | null
          role_multiplier: number | null
          season: string
          steals_per_game: number | null
          team_context_multiplier: number | null
          true_shooting_pct: number | null
          turnovers_per_game: number | null
          updated_at: string
          usage_rate: number | null
          win_shares: number | null
        }
        Insert: {
          assists_per_game?: number | null
          blocks_per_game?: number | null
          bpm?: number | null
          fair_value?: number | null
          games_played?: number | null
          id?: string
          minutes_per_game?: number | null
          player_id: string
          points_per_game?: number | null
          rebounds_per_game?: number | null
          role_multiplier?: number | null
          season: string
          steals_per_game?: number | null
          team_context_multiplier?: number | null
          true_shooting_pct?: number | null
          turnovers_per_game?: number | null
          updated_at?: string
          usage_rate?: number | null
          win_shares?: number | null
        }
        Update: {
          assists_per_game?: number | null
          blocks_per_game?: number | null
          bpm?: number | null
          fair_value?: number | null
          games_played?: number | null
          id?: string
          minutes_per_game?: number | null
          player_id?: string
          points_per_game?: number | null
          rebounds_per_game?: number | null
          role_multiplier?: number | null
          season?: string
          steals_per_game?: number | null
          team_context_multiplier?: number | null
          true_shooting_pct?: number | null
          turnovers_per_game?: number | null
          updated_at?: string
          usage_rate?: number | null
          win_shares?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "player_stats_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      players: {
        Row: {
          change_percentage: number
          debut_year: number | null
          external_id: string | null
          high_52w: number | null
          id: string
          image_url: string | null
          is_active: boolean
          low_52w: number | null
          market_cap: number
          name: string
          player_order: number | null
          position: string | null
          price: number
          team: string | null
          ticker: string | null
          updated_at: string
          volume: number
        }
        Insert: {
          change_percentage?: number
          debut_year?: number | null
          external_id?: string | null
          high_52w?: number | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          low_52w?: number | null
          market_cap?: number
          name: string
          player_order?: number | null
          position?: string | null
          price?: number
          team?: string | null
          ticker?: string | null
          updated_at?: string
          volume?: number
        }
        Update: {
          change_percentage?: number
          debut_year?: number | null
          external_id?: string | null
          high_52w?: number | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          low_52w?: number | null
          market_cap?: number
          name?: string
          player_order?: number | null
          position?: string | null
          price?: number
          team?: string | null
          ticker?: string | null
          updated_at?: string
          volume?: number
        }
        Relationships: []
      }
      portfolios: {
        Row: {
          average_buy_price: number
          id: string
          player_id: string
          shares_owned: number
          updated_at: string
          user_id: string
        }
        Insert: {
          average_buy_price?: number
          id?: string
          player_id: string
          shares_owned?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          average_buy_price?: number
          id?: string
          player_id?: string
          shares_owned?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "portfolios_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "portfolios_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      price_history: {
        Row: {
          id: number
          player_id: string
          price: number
          recorded_at: string
        }
        Insert: {
          id?: number
          player_id: string
          price: number
          recorded_at?: string
        }
        Update: {
          id?: number
          player_id?: string
          price?: number
          recorded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "price_history_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active_title: string | null
          balance: number
          bio_thesis: string | null
          created_at: string
          id: string
          last_allowance_at: string | null
          peak_realized_pnl: number
          realized_pnl: number
          updated_at: string
          username: string
          worst_realized_pnl: number
        }
        Insert: {
          active_title?: string | null
          balance?: number
          bio_thesis?: string | null
          created_at?: string
          id: string
          last_allowance_at?: string | null
          peak_realized_pnl?: number
          realized_pnl?: number
          updated_at?: string
          username: string
          worst_realized_pnl?: number
        }
        Update: {
          active_title?: string | null
          balance?: number
          bio_thesis?: string | null
          created_at?: string
          id?: string
          last_allowance_at?: string | null
          peak_realized_pnl?: number
          realized_pnl?: number
          updated_at?: string
          username?: string
          worst_realized_pnl?: number
        }
        Relationships: []
      }
      terms_of_day: {
        Row: {
          created_at: string
          definition: string
          id: number
          position: number
          term: string
        }
        Insert: {
          created_at?: string
          definition: string
          id?: number
          position: number
          term: string
        }
        Update: {
          created_at?: string
          definition?: string
          id?: number
          position?: number
          term?: string
        }
        Relationships: []
      }
      transaction_history: {
        Row: {
          created_at: string
          id: string
          player_id: string
          price_per_share: number
          shares: number
          thesis: string | null
          total_cost: number
          type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          player_id: string
          price_per_share: number
          shares: number
          thesis?: string | null
          total_cost: number
          type: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          player_id?: string
          price_per_share?: number
          shares?: number
          thesis?: string | null
          total_cost?: number
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transaction_history_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transaction_history_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
          id: string
        }
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
          id?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
          id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_weekly_allowance: { Args: never; Returns: Json }
      delete_my_account: { Args: never; Returns: Json }
      execute_buy: {
        Args: { p_player_id: string; p_shares: number; p_thesis?: string }
        Returns: Json
      }
      execute_pending_orders: { Args: never; Returns: Json }
      execute_sell: {
        Args: { p_player_id: string; p_shares: number; p_thesis?: string }
        Returns: Json
      }
      get_cron_secret: { Args: never; Returns: string }
      get_leaderboard: {
        Args: never
        Returns: {
          balance: number
          holdings: number
          id: string
          net_worth: number
          username: string
        }[]
      }
      get_league_leaderboard: {
        Args: { p_league_id: string }
        Returns: {
          balance: number
          holdings: number
          id: string
          net_worth: number
          username: string
        }[]
      }
      is_league_member: {
        Args: { _league_id: string; _user_id: string }
        Returns: boolean
      }
      join_league_by_code: { Args: { p_code: string }; Returns: Json }
    }
    Enums: {
      order_kind:
        | "STOP_LOSS"
        | "STOP_LIMIT"
        | "TAKE_PROFIT"
        | "LIMIT_BUY"
        | "SHORT"
      order_status: "OPEN" | "FILLED" | "CANCELLED" | "EXPIRED"
      order_tif: "GTC" | "DAY"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      order_kind: [
        "STOP_LOSS",
        "STOP_LIMIT",
        "TAKE_PROFIT",
        "LIMIT_BUY",
        "SHORT",
      ],
      order_status: ["OPEN", "FILLED", "CANCELLED", "EXPIRED"],
      order_tif: ["GTC", "DAY"],
    },
  },
} as const
