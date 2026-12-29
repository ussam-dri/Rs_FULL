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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      additive_groups: {
        Row: {
          created_at: string
          id: string
          is_archived: boolean
          max_select: number
          min_select: number
          name_ar: string | null
          name_en: string | null
          name_fr: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_archived?: boolean
          max_select?: number
          min_select?: number
          name_ar?: string | null
          name_en?: string | null
          name_fr: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          is_archived?: boolean
          max_select?: number
          min_select?: number
          name_ar?: string | null
          name_en?: string | null
          name_fr?: string
          sort_order?: number
        }
        Relationships: []
      }
      additives: {
        Row: {
          created_at: string
          group_id: string
          id: string
          is_available: boolean
          name_ar: string | null
          name_en: string | null
          name_fr: string
          price: number
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          is_available?: boolean
          name_ar?: string | null
          name_en?: string | null
          name_fr: string
          price?: number
          sort_order?: number
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          is_available?: boolean
          name_ar?: string | null
          name_en?: string | null
          name_fr?: string
          price?: number
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "additives_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "additive_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      addresses: {
        Row: {
          address: string
          created_at: string
          delivery_note: string | null
          id: string
          is_default: boolean
          label: string | null
          landmark: string | null
          latitude: number | null
          longitude: number | null
          neighbourhood: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address: string
          created_at?: string
          delivery_note?: string | null
          id?: string
          is_default?: boolean
          label?: string | null
          landmark?: string | null
          latitude?: number | null
          longitude?: number | null
          neighbourhood?: string | null
          user_id: string
        }
        Update: {
          address?: string
          created_at?: string
          delivery_note?: string | null
          id?: string
          is_default?: boolean
          label?: string | null
          landmark?: string | null
          latitude?: number | null
          longitude?: number | null
          neighbourhood?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "addresses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      banners: {
        Row: {
          created_at: string
          ends_at: string | null
          id: string
          image_url: string
          is_active: boolean
          link: string | null
          sort_order: number
          starts_at: string | null
          title_ar: string | null
          title_en: string | null
          title_fr: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at?: string | null
          id?: string
          image_url: string
          is_active?: boolean
          link?: string | null
          sort_order?: number
          starts_at?: string | null
          title_ar?: string | null
          title_en?: string | null
          title_fr?: string | null
        }
        Update: {
          created_at?: string
          ends_at?: string | null
          id?: string
          image_url?: string
          is_active?: boolean
          link?: string | null
          sort_order?: number
          starts_at?: string | null
          title_ar?: string | null
          title_en?: string | null
          title_fr?: string | null
        }
        Relationships: []
      }
      cash_handovers: {
        Row: {
          amount: number
          created_at: string
          driver_id: string
          id: string
          note: string | null
          recorded_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          driver_id: string
          id?: string
          note?: string | null
          recorded_by?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          driver_id?: string
          id?: string
          note?: string | null
          recorded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cash_handovers_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          id: string
          is_archived: boolean
          is_visible: boolean
          name_ar: string | null
          name_en: string | null
          name_fr: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_archived?: boolean
          is_visible?: boolean
          name_ar?: string | null
          name_en?: string | null
          name_fr: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_archived?: boolean
          is_visible?: boolean
          name_ar?: string | null
          name_en?: string | null
          name_fr?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      drivers: {
        Row: {
          created_at: string
          display_name: string
          id: string
          is_active: boolean
          is_online: boolean
          last_latitude: number | null
          last_longitude: number | null
          location_updated_at: string | null
          phone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name: string
          id?: string
          is_active?: boolean
          is_online?: boolean
          last_latitude?: number | null
          last_longitude?: number | null
          location_updated_at?: string | null
          phone?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          is_active?: boolean
          is_online?: boolean
          last_latitude?: number | null
          last_longitude?: number | null
          location_updated_at?: string | null
          phone?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "drivers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      favorites: {
        Row: {
          created_at: string
          item_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          item_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          item_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      item_additive_groups: {
        Row: {
          group_id: string
          item_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          group_id: string
          item_id: string
          sort_order?: number
        }
        Update: {
          group_id?: string
          item_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "item_additive_groups_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "additive_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "item_additive_groups_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      item_variants: {
        Row: {
          created_at: string
          id: string
          is_available: boolean
          item_id: string
          name_ar: string | null
          name_en: string | null
          name_fr: string
          price: number
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_available?: boolean
          item_id: string
          name_ar?: string | null
          name_en?: string | null
          name_fr: string
          price: number
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          is_available?: boolean
          item_id?: string
          name_ar?: string | null
          name_en?: string | null
          name_fr?: string
          price?: number
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "item_variants_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      items: {
        Row: {
          available_weekdays: number[] | null
          category_id: string
          created_at: string
          description_ar: string | null
          description_en: string | null
          description_fr: string | null
          id: string
          image_url: string | null
          is_archived: boolean
          is_available: boolean
          is_sample: boolean
          is_visible: boolean
          name_ar: string | null
          name_en: string | null
          name_fr: string
          needs_review: boolean
          price: number
          review_note: string | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          available_weekdays?: number[] | null
          category_id: string
          created_at?: string
          description_ar?: string | null
          description_en?: string | null
          description_fr?: string | null
          id?: string
          image_url?: string | null
          is_archived?: boolean
          is_available?: boolean
          is_sample?: boolean
          is_visible?: boolean
          name_ar?: string | null
          name_en?: string | null
          name_fr: string
          needs_review?: boolean
          price: number
          review_note?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          available_weekdays?: number[] | null
          category_id?: string
          created_at?: string
          description_ar?: string | null
          description_en?: string | null
          description_fr?: string | null
          id?: string
          image_url?: string | null
          is_archived?: boolean
          is_available?: boolean
          is_sample?: boolean
          is_visible?: boolean
          name_ar?: string | null
          name_en?: string | null
          name_fr?: string
          needs_review?: boolean
          price?: number
          review_note?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_broadcasts: {
        Row: {
          body: string
          created_at: string
          failed_count: number
          id: string
          recipients: number
          sent_by: string | null
          sent_count: number
          title: string
          url: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          failed_count?: number
          id?: string
          recipients?: number
          sent_by?: string | null
          sent_count?: number
          title: string
          url?: string
        }
        Update: {
          body?: string
          created_at?: string
          failed_count?: number
          id?: string
          recipients?: number
          sent_by?: string | null
          sent_count?: number
          title?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_broadcasts_sent_by_fkey"
            columns: ["sent_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      offers: {
        Row: {
          category_id: string | null
          created_at: string
          description_ar: string | null
          description_en: string | null
          description_fr: string | null
          ends_at: string | null
          id: string
          image_url: string | null
          is_active: boolean
          item_id: string | null
          kind: Database["public"]["Enums"]["discount_kind"]
          min_order: number
          scope: Database["public"]["Enums"]["offer_scope"]
          starts_at: string | null
          title_ar: string | null
          title_en: string | null
          title_fr: string
          value: number
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          created_at?: string
          description_ar?: string | null
          description_en?: string | null
          description_fr?: string | null
          ends_at?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          item_id?: string | null
          kind?: Database["public"]["Enums"]["discount_kind"]
          min_order?: number
          scope: Database["public"]["Enums"]["offer_scope"]
          starts_at?: string | null
          title_ar?: string | null
          title_en?: string | null
          title_fr: string
          value?: number
        }
        Update: {
          category_id?: string | null
          created_at?: string
          description_ar?: string | null
          description_en?: string | null
          description_fr?: string | null
          ends_at?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          item_id?: string | null
          kind?: Database["public"]["Enums"]["discount_kind"]
          min_order?: number
          scope?: Database["public"]["Enums"]["offer_scope"]
          starts_at?: string | null
          title_ar?: string | null
          title_en?: string | null
          title_fr?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "offers_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      order_item_additives: {
        Row: {
          additive_id: string | null
          group_name: string
          id: string
          name_ar: string | null
          name_en: string | null
          name_fr: string
          order_item_id: string
          price: number
        }
        ComputedFields: never
        Insert: {
          additive_id?: string | null
          group_name: string
          id?: string
          name_ar?: string | null
          name_en?: string | null
          name_fr: string
          order_item_id: string
          price?: number
        }
        Update: {
          additive_id?: string | null
          group_name?: string
          id?: string
          name_ar?: string | null
          name_en?: string | null
          name_fr?: string
          order_item_id?: string
          price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_item_additives_additive_id_fkey"
            columns: ["additive_id"]
            isOneToOne: false
            referencedRelation: "additives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_item_additives_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          additives_unit_total: number
          id: string
          item_id: string | null
          line_total: number
          name_ar: string | null
          name_en: string | null
          name_fr: string
          note: string | null
          order_id: string
          quantity: number
          sort_order: number
          unit_discount: number
          unit_price: number
          variant_id: string | null
          variant_name: string | null
        }
        ComputedFields: never
        Insert: {
          additives_unit_total?: number
          id?: string
          item_id?: string | null
          line_total: number
          name_ar?: string | null
          name_en?: string | null
          name_fr: string
          note?: string | null
          order_id: string
          quantity: number
          sort_order?: number
          unit_discount?: number
          unit_price: number
          variant_id?: string | null
          variant_name?: string | null
        }
        Update: {
          additives_unit_total?: number
          id?: string
          item_id?: string | null
          line_total?: number
          name_ar?: string | null
          name_en?: string | null
          name_fr?: string
          note?: string | null
          order_id?: string
          quantity?: number
          sort_order?: number
          unit_discount?: number
          unit_price?: number
          variant_id?: string | null
          variant_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "item_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      order_status_history: {
        Row: {
          changed_by: string | null
          created_at: string
          from_status: Database["public"]["Enums"]["order_status"] | null
          id: string
          note: string | null
          order_id: string
          to_status: Database["public"]["Enums"]["order_status"]
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: string
          note?: string | null
          order_id: string
          to_status: Database["public"]["Enums"]["order_status"]
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: string
          note?: string | null
          order_id?: string
          to_status?: Database["public"]["Enums"]["order_status"]
        }
        Relationships: [
          {
            foreignKeyName: "order_status_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          address: string
          cancel_reason: string | null
          cash_collected: number | null
          change_due: number | null
          created_at: string
          customer_name: string
          customer_phone: string
          delivered_at: string | null
          delivery_fee: number
          delivery_note: string | null
          distance_km: number | null
          driver_id: string | null
          failure_reason: string | null
          id: string
          idempotency_key: string
          item_discount: number
          landmark: string | null
          language: string
          latitude: number | null
          longitude: number | null
          neighbourhood: string | null
          offer_discount: number
          order_number: number
          pay_with: number | null
          promo_code: string | null
          promo_code_id: string | null
          promo_discount: number
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address: string
          cancel_reason?: string | null
          cash_collected?: number | null
          change_due?: number | null
          created_at?: string
          customer_name: string
          customer_phone: string
          delivered_at?: string | null
          delivery_fee?: number
          delivery_note?: string | null
          distance_km?: number | null
          driver_id?: string | null
          failure_reason?: string | null
          id?: string
          idempotency_key: string
          item_discount?: number
          landmark?: string | null
          language?: string
          latitude?: number | null
          longitude?: number | null
          neighbourhood?: string | null
          offer_discount?: number
          order_number?: never
          pay_with?: number | null
          promo_code?: string | null
          promo_code_id?: string | null
          promo_discount?: number
          status?: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string
          cancel_reason?: string | null
          cash_collected?: number | null
          change_due?: number | null
          created_at?: string
          customer_name?: string
          customer_phone?: string
          delivered_at?: string | null
          delivery_fee?: number
          delivery_note?: string | null
          distance_km?: number | null
          driver_id?: string | null
          failure_reason?: string | null
          id?: string
          idempotency_key?: string
          item_discount?: number
          landmark?: string | null
          language?: string
          latitude?: number | null
          longitude?: number | null
          neighbourhood?: string | null
          offer_discount?: number
          order_number?: never
          pay_with?: number | null
          promo_code?: string | null
          promo_code_id?: string | null
          promo_discount?: number
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number
          total?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_promo_code_id_fkey"
            columns: ["promo_code_id"]
            isOneToOne: false
            referencedRelation: "promo_codes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string | null
          id: string
          is_blocked: boolean
          phone: string | null
          preferred_language: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name?: string | null
          id: string
          is_blocked?: boolean
          phone?: string | null
          preferred_language?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          full_name?: string | null
          id?: string
          is_blocked?: boolean
          phone?: string | null
          preferred_language?: string
          updated_at?: string
        }
        Relationships: []
      }
      promo_codes: {
        Row: {
          code: string
          created_at: string
          ends_at: string | null
          free_delivery: boolean
          id: string
          is_active: boolean
          kind: Database["public"]["Enums"]["discount_kind"]
          min_order: number
          starts_at: string | null
          usage_limit: number | null
          used_count: number
          value: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          ends_at?: string | null
          free_delivery?: boolean
          id?: string
          is_active?: boolean
          kind?: Database["public"]["Enums"]["discount_kind"]
          min_order?: number
          starts_at?: string | null
          usage_limit?: number | null
          used_count?: number
          value?: number
        }
        Update: {
          code?: string
          created_at?: string
          ends_at?: string | null
          free_delivery?: boolean
          id?: string
          is_active?: boolean
          kind?: Database["public"]["Enums"]["discount_kind"]
          min_order?: number
          starts_at?: string | null
          usage_limit?: number | null
          used_count?: number
          value?: number
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_seen_at: string
          p256dh: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_seen_at?: string
          p256dh: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_seen_at?: string
          p256dh?: string
        }
        Relationships: []
      }
      settings: {
        Row: {
          accepting_orders: boolean
          delivery_fee: number
          free_delivery_threshold: number | null
          id: number
          logo_url: string | null
          max_distance_km: number | null
          min_order: number
          opening_hours: NonNullable<Json>
          phone: string | null
          restaurant_latitude: number
          restaurant_longitude: number
          restaurant_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepting_orders?: boolean
          delivery_fee?: number
          free_delivery_threshold?: number | null
          id?: number
          logo_url?: string | null
          max_distance_km?: number | null
          min_order?: number
          opening_hours?: NonNullable<Json>
          phone?: string | null
          restaurant_latitude?: number
          restaurant_longitude?: number
          restaurant_name?: string
          updated_at?: string
        }
        Update: {
          accepting_orders?: boolean
          delivery_fee?: number
          free_delivery_threshold?: number | null
          id?: number
          logo_url?: string | null
          max_distance_km?: number | null
          min_order?: number
          opening_hours?: NonNullable<Json>
          phone?: string | null
          restaurant_latitude?: number
          restaurant_longitude?: number
          restaurant_name?: string
          updated_at?: string
        }
        Relationships: []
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
      _compute_order: {
        Args: {
          p_items: Json
          p_latitude: number
          p_longitude: number
          p_promo_code: string
        }
        Returns: Json
      }
      admin_add_driver: {
        Args: { p_name: string; p_phone: string }
        Returns: string
      }
      admin_save_menu_item: {
        Args: {
          p_groups: Json
          p_item: Json
          p_item_id: string
          p_variants: Json
        }
        Returns: undefined
      }
      assign_driver: {
        Args: { p_driver_id: string; p_order_id: string }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_open_now: { Args: Record<PropertyKey, never>; Returns: boolean }
      normalize_ma_phone: { Args: { p: string }; Returns: string }
      order_driver_location: { Args: { p_order_id: string }; Returns: Json }
      order_stats: {
        Args: { p_driver_id?: string; p_from: string }
        Returns: Json
      }
      place_order: {
        Args: {
          p_customer: Json
          p_idempotency_key: string
          p_items: Json
          p_language?: string
          p_latitude?: number
          p_longitude?: number
          p_pay_with?: number
          p_promo_code?: string
        }
        Returns: Json
      }
      quote_order: {
        Args: {
          p_items: Json
          p_latitude?: number
          p_longitude?: number
          p_promo_code?: string
        }
        Returns: Json
      }
      set_driver_location: {
        Args: { p_latitude: number; p_longitude: number }
        Returns: undefined
      }
      set_driver_online: { Args: { p_online: boolean }; Returns: undefined }
      set_order_status: {
        Args: {
          p_cash_collected?: number
          p_note?: string
          p_order_id: string
          p_status: Database["public"]["Enums"]["order_status"]
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "driver" | "client"
      discount_kind: "percent" | "fixed"
      offer_scope: "item" | "category" | "cart" | "delivery"
      order_status:
        | "new"
        | "accepted"
        | "preparing"
        | "ready"
        | "picked_up"
        | "on_the_way"
        | "delivered"
        | "cancelled"
        | "failed"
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
      app_role: ["admin", "driver", "client"],
      discount_kind: ["percent", "fixed"],
      offer_scope: ["item", "category", "cart", "delivery"],
      order_status: [
        "new",
        "accepted",
        "preparing",
        "ready",
        "picked_up",
        "on_the_way",
        "delivered",
        "cancelled",
        "failed",
      ],
    },
  },
} as const
