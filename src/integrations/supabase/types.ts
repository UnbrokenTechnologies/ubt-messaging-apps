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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      admin_audit_events: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
          ip_hash: string | null
          redacted_details: Json
          request_id: string | null
          target_id: string | null
          target_type: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          ip_hash?: string | null
          redacted_details?: Json
          request_id?: string | null
          target_id?: string | null
          target_type?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          ip_hash?: string | null
          redacted_details?: Json
          request_id?: string | null
          target_id?: string | null
          target_type?: string | null
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: []
      }
      appeals: {
        Row: {
          created_at: string
          id: string
          moderation_action_id: string
          reason: string
          reviewed_at: string | null
          status: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          moderation_action_id: string
          reason: string
          reviewed_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          moderation_action_id?: string
          reason?: string
          reviewed_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "appeals_moderation_action_id_fkey"
            columns: ["moderation_action_id"]
            isOneToOne: false
            referencedRelation: "moderation_actions"
            referencedColumns: ["id"]
          },
        ]
      }
      blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: []
      }
      chat_requests: {
        Row: {
          created_at: string
          decided_at: string | null
          id: string
          recipient_id: string
          requester_id: string
          state: Database["public"]["Enums"]["chat_request_state"]
        }
        Insert: {
          created_at?: string
          decided_at?: string | null
          id?: string
          recipient_id: string
          requester_id: string
          state?: Database["public"]["Enums"]["chat_request_state"]
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          id?: string
          recipient_id?: string
          requester_id?: string
          state?: Database["public"]["Enums"]["chat_request_state"]
        }
        Relationships: []
      }
      contacts: {
        Row: {
          alias: string | null
          contact_user_id: string
          created_at: string
          id: string
          owner_id: string
        }
        Insert: {
          alias?: string | null
          contact_user_id: string
          created_at?: string
          id?: string
          owner_id: string
        }
        Update: {
          alias?: string | null
          contact_user_id?: string
          created_at?: string
          id?: string
          owner_id?: string
        }
        Relationships: []
      }
      conversation_invites: {
        Row: {
          conversation_id: string
          created_by: string
          expires_at: string
          id: string
          max_uses: number
          revoked_at: string | null
          token_hash: string
          uses_count: number
        }
        Insert: {
          conversation_id: string
          created_by: string
          expires_at: string
          id?: string
          max_uses?: number
          revoked_at?: string | null
          token_hash: string
          uses_count?: number
        }
        Update: {
          conversation_id?: string
          created_by?: string
          expires_at?: string
          id?: string
          max_uses?: number
          revoked_at?: string | null
          token_hash?: string
          uses_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "conversation_invites_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_members: {
        Row: {
          archived_at: string | null
          conversation_id: string
          joined_at: string
          last_read_message_id: string | null
          left_at: string | null
          muted_until: string | null
          role: string
          user_id: string
        }
        Insert: {
          archived_at?: string | null
          conversation_id: string
          joined_at?: string
          last_read_message_id?: string | null
          left_at?: string | null
          muted_until?: string | null
          role?: string
          user_id: string
        }
        Update: {
          archived_at?: string | null
          conversation_id?: string
          joined_at?: string
          last_read_message_id?: string | null
          left_at?: string | null
          muted_until?: string | null
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_members_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          avatar_object_id: string | null
          created_at: string
          created_by: string | null
          id: string
          kind: Database["public"]["Enums"]["conversation_kind"]
          title_ciphertext: string | null
          updated_at: string
        }
        Insert: {
          avatar_object_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind: Database["public"]["Enums"]["conversation_kind"]
          title_ciphertext?: string | null
          updated_at?: string
        }
        Update: {
          avatar_object_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["conversation_kind"]
          title_ciphertext?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      device_one_time_prekeys: {
        Row: {
          consumed_at: string | null
          device_id: string
          id: string
          key_id: string
          public_key: string
        }
        Insert: {
          consumed_at?: string | null
          device_id: string
          id?: string
          key_id: string
          public_key: string
        }
        Update: {
          consumed_at?: string | null
          device_id?: string
          id?: string
          key_id?: string
          public_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "device_one_time_prekeys_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["id"]
          },
        ]
      }
      device_verifications: {
        Row: {
          id: string
          verified_at: string
          verified_device_id: string
          verifier_device_id: string
        }
        Insert: {
          id?: string
          verified_at?: string
          verified_device_id: string
          verifier_device_id: string
        }
        Update: {
          id?: string
          verified_at?: string
          verified_device_id?: string
          verifier_device_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "device_verifications_verified_device_id_fkey"
            columns: ["verified_device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "device_verifications_verifier_device_id_fkey"
            columns: ["verifier_device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["id"]
          },
        ]
      }
      devices: {
        Row: {
          created_at: string
          device_label: string
          id: string
          identity_public_key: string
          last_seen_at: string
          revoked_at: string | null
          signed_prekey: string
          signed_prekey_signature: string
          user_id: string
        }
        Insert: {
          created_at?: string
          device_label?: string
          id?: string
          identity_public_key: string
          last_seen_at?: string
          revoked_at?: string | null
          signed_prekey: string
          signed_prekey_signature: string
          user_id: string
        }
        Update: {
          created_at?: string
          device_label?: string
          id?: string
          identity_public_key?: string
          last_seen_at?: string
          revoked_at?: string | null
          signed_prekey?: string
          signed_prekey_signature?: string
          user_id?: string
        }
        Relationships: []
      }
      direct_conversation_pairs: {
        Row: {
          conversation_id: string
          user_high_id: string
          user_low_id: string
        }
        Insert: {
          conversation_id: string
          user_high_id: string
          user_low_id: string
        }
        Update: {
          conversation_id?: string
          user_high_id?: string
          user_low_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "direct_conversation_pairs_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: true
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_flags: {
        Row: {
          enabled: boolean
          key: string
          rollout_percent: number
          updated_at: string
        }
        Insert: {
          enabled?: boolean
          key: string
          rollout_percent?: number
          updated_at?: string
        }
        Update: {
          enabled?: boolean
          key?: string
          rollout_percent?: number
          updated_at?: string
        }
        Relationships: []
      }
      media_objects: {
        Row: {
          bucket: string
          created_at: string
          declared_mime: string | null
          detected_ciphertext_mime: string | null
          duration_ms: number | null
          encrypted_size_bytes: number
          encryption_scheme: string
          expires_at: string | null
          height: number | null
          id: string
          media_kind: string | null
          object_path: string
          owner_id: string
          sha256_ciphertext: string | null
          upload_state: Database["public"]["Enums"]["upload_state"]
          width: number | null
        }
        Insert: {
          bucket?: string
          created_at?: string
          declared_mime?: string | null
          detected_ciphertext_mime?: string | null
          duration_ms?: number | null
          encrypted_size_bytes?: number
          encryption_scheme?: string
          expires_at?: string | null
          height?: number | null
          id?: string
          media_kind?: string | null
          object_path: string
          owner_id: string
          sha256_ciphertext?: string | null
          upload_state?: Database["public"]["Enums"]["upload_state"]
          width?: number | null
        }
        Update: {
          bucket?: string
          created_at?: string
          declared_mime?: string | null
          detected_ciphertext_mime?: string | null
          duration_ms?: number | null
          encrypted_size_bytes?: number
          encryption_scheme?: string
          expires_at?: string | null
          height?: number | null
          id?: string
          media_kind?: string | null
          object_path?: string
          owner_id?: string
          sha256_ciphertext?: string | null
          upload_state?: Database["public"]["Enums"]["upload_state"]
          width?: number | null
        }
        Relationships: []
      }
      message_attachments: {
        Row: {
          encrypted_metadata: Json
          media_object_id: string
          message_id: string
          ordinal: number
        }
        Insert: {
          encrypted_metadata?: Json
          media_object_id: string
          message_id: string
          ordinal?: number
        }
        Update: {
          encrypted_metadata?: Json
          media_object_id?: string
          message_id?: string
          ordinal?: number
        }
        Relationships: [
          {
            foreignKeyName: "message_attachments_media_object_id_fkey"
            columns: ["media_object_id"]
            isOneToOne: false
            referencedRelation: "media_objects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_attachments_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      message_pins: {
        Row: {
          conversation_id: string
          message_id: string
          pinned_at: string
          pinned_by: string | null
        }
        Insert: {
          conversation_id: string
          message_id: string
          pinned_at?: string
          pinned_by?: string | null
        }
        Update: {
          conversation_id?: string
          message_id?: string
          pinned_at?: string
          pinned_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "message_pins_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_pins_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      message_reactions: {
        Row: {
          created_at: string
          message_id: string
          reaction_ciphertext: string
          user_id: string
        }
        Insert: {
          created_at?: string
          message_id: string
          reaction_ciphertext: string
          user_id: string
        }
        Update: {
          created_at?: string
          message_id?: string
          reaction_ciphertext?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      message_receipts: {
        Row: {
          delivered_at: string | null
          message_id: string
          read_at: string | null
          recipient_user_id: string
        }
        Insert: {
          delivered_at?: string | null
          message_id: string
          read_at?: string | null
          recipient_user_id: string
        }
        Update: {
          delivered_at?: string | null
          message_id?: string
          read_at?: string | null
          recipient_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_receipts_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      message_recipient_envelopes: {
        Row: {
          encrypted_key_envelope: string
          message_id: string
          recipient_device_id: string
        }
        Insert: {
          encrypted_key_envelope: string
          message_id: string
          recipient_device_id: string
        }
        Update: {
          encrypted_key_envelope?: string
          message_id?: string
          recipient_device_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_recipient_envelopes_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_recipient_envelopes_recipient_device_id_fkey"
            columns: ["recipient_device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["id"]
          },
        ]
      }
      message_tombstones: {
        Row: {
          hidden_at: string
          message_id: string
          user_id: string
        }
        Insert: {
          hidden_at?: string
          message_id: string
          user_id: string
        }
        Update: {
          hidden_at?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_tombstones_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          ciphertext: string
          client_nonce: string
          conversation_id: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          expires_at: string | null
          id: string
          kind: string
          protocol_version: string
          reply_to_id: string | null
          sender_device_id: string | null
          sender_id: string | null
        }
        Insert: {
          ciphertext: string
          client_nonce: string
          conversation_id: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          expires_at?: string | null
          id?: string
          kind?: string
          protocol_version?: string
          reply_to_id?: string | null
          sender_device_id?: string | null
          sender_id?: string | null
        }
        Update: {
          ciphertext?: string
          client_nonce?: string
          conversation_id?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          expires_at?: string | null
          id?: string
          kind?: string
          protocol_version?: string
          reply_to_id?: string | null
          sender_device_id?: string | null
          sender_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_device_id_fkey"
            columns: ["sender_device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["id"]
          },
        ]
      }
      moderation_actions: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          id: string
          reason: string | null
          report_id: string | null
          target_user_id: string
        }
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          id?: string
          reason?: string | null
          report_id?: string | null
          target_user_id: string
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          id?: string
          reason?: string | null
          report_id?: string | null
          target_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "moderation_actions_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
        ]
      }
      permissions: {
        Row: {
          code: string
          description: string
          id: string
        }
        Insert: {
          code: string
          description?: string
          id?: string
        }
        Update: {
          code?: string
          description?: string
          id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_object_id: string | null
          bio: string | null
          created_at: string
          display_name: string | null
          id: string
          suspended_at: string | null
          updated_at: string
          username: string | null
        }
        Insert: {
          avatar_object_id?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          suspended_at?: string | null
          updated_at?: string
          username?: string | null
        }
        Update: {
          avatar_object_id?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          suspended_at?: string | null
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          created_at: string
          device_id: string | null
          endpoint_ciphertext: string
          id: string
          keys_ciphertext: string
          revoked_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          device_id?: string | null
          endpoint_ciphertext: string
          id?: string
          keys_ciphertext: string
          revoked_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          device_id?: string | null
          endpoint_ciphertext?: string
          id?: string
          keys_ciphertext?: string
          revoked_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limit_counters: {
        Row: {
          counter: number
          scope: string
          subject_hash: string
          window_start: string
        }
        Insert: {
          counter?: number
          scope: string
          subject_hash: string
          window_start: string
        }
        Update: {
          counter?: number
          scope?: string
          subject_hash?: string
          window_start?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          conversation_id: string | null
          created_at: string
          id: string
          reason: string
          reported_user_id: string
          reporter_id: string
          resolved_at: string | null
          state: Database["public"]["Enums"]["report_state"]
          submitted_evidence_object_id: string | null
        }
        Insert: {
          conversation_id?: string | null
          created_at?: string
          id?: string
          reason: string
          reported_user_id: string
          reporter_id: string
          resolved_at?: string | null
          state?: Database["public"]["Enums"]["report_state"]
          submitted_evidence_object_id?: string | null
        }
        Update: {
          conversation_id?: string | null
          created_at?: string
          id?: string
          reason?: string
          reported_user_id?: string
          reporter_id?: string
          resolved_at?: string | null
          state?: Database["public"]["Enums"]["report_state"]
          submitted_evidence_object_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reports_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_submitted_evidence_object_id_fkey"
            columns: ["submitted_evidence_object_id"]
            isOneToOne: false
            referencedRelation: "media_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          permission_id: string
          role_id: string
        }
        Insert: {
          permission_id: string
          role_id: string
        }
        Update: {
          permission_id?: string
          role_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_id_fkey"
            columns: ["permission_id"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_permissions_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      roles: {
        Row: {
          code: Database["public"]["Enums"]["admin_role_code"]
          description: string
          id: string
        }
        Insert: {
          code: Database["public"]["Enums"]["admin_role_code"]
          description?: string
          id?: string
        }
        Update: {
          code?: Database["public"]["Enums"]["admin_role_code"]
          description?: string
          id?: string
        }
        Relationships: []
      }
      security_events: {
        Row: {
          category: string
          created_at: string
          id: string
          redacted_context: Json
          severity: string
          user_id: string | null
        }
        Insert: {
          category: string
          created_at?: string
          id?: string
          redacted_context?: Json
          severity?: string
          user_id?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          redacted_context?: Json
          severity?: string
          user_id?: string | null
        }
        Relationships: []
      }
      sessions_audit: {
        Row: {
          created_at: string
          device_id: string | null
          event_type: string
          id: string
          ip_hash: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          device_id?: string | null
          event_type: string
          id?: string
          ip_hash?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          device_id?: string | null
          event_type?: string
          id?: string
          ip_hash?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessions_audit_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["id"]
          },
        ]
      }
      storage_quotas: {
        Row: {
          max_bytes: number
          reset_at: string | null
          used_bytes: number
          user_id: string
        }
        Insert: {
          max_bytes?: number
          reset_at?: string | null
          used_bytes?: number
          user_id: string
        }
        Update: {
          max_bytes?: number
          reset_at?: string | null
          used_bytes?: number
          user_id?: string
        }
        Relationships: []
      }
      stories: {
        Row: {
          audience_mode: string
          created_at: string
          deleted_at: string | null
          duration_limit_seconds: number | null
          encrypted_caption: string | null
          expires_at: string
          id: string
          kind: string
          media_object_id: string | null
          owner_id: string
        }
        Insert: {
          audience_mode?: string
          created_at?: string
          deleted_at?: string | null
          duration_limit_seconds?: number | null
          encrypted_caption?: string | null
          expires_at?: string
          id?: string
          kind?: string
          media_object_id?: string | null
          owner_id: string
        }
        Update: {
          audience_mode?: string
          created_at?: string
          deleted_at?: string | null
          duration_limit_seconds?: number | null
          encrypted_caption?: string | null
          expires_at?: string
          id?: string
          kind?: string
          media_object_id?: string | null
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stories_media_object_id_fkey"
            columns: ["media_object_id"]
            isOneToOne: false
            referencedRelation: "media_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      story_audience: {
        Row: {
          allowed: boolean
          story_id: string
          viewer_id: string
        }
        Insert: {
          allowed?: boolean
          story_id: string
          viewer_id: string
        }
        Update: {
          allowed?: boolean
          story_id?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_audience_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      story_replies: {
        Row: {
          created_at: string
          id: string
          message_id: string
          story_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message_id: string
          story_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message_id?: string
          story_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_replies_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "story_replies_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      story_views: {
        Row: {
          story_id: string
          viewed_at: string
          viewer_id: string
        }
        Insert: {
          story_id: string
          viewed_at?: string
          viewer_id: string
        }
        Update: {
          story_id?: string
          viewed_at?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_views_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      upload_policies: {
        Row: {
          daily_limit: number
          enabled: boolean
          id: string
          max_bytes: number
          media_kind: string
          mime_allowlist: Json
          role_scope: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          daily_limit?: number
          enabled?: boolean
          id?: string
          max_bytes: number
          media_kind: string
          mime_allowlist?: Json
          role_scope?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          daily_limit?: number
          enabled?: boolean
          id?: string
          max_bytes?: number
          media_kind?: string
          mime_allowlist?: Json
          role_scope?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      upload_sessions: {
        Row: {
          declared_size_bytes: number
          expires_at: string
          finalized_at: string | null
          id: string
          media_object_id: string
          owner_id: string
          uploaded_bytes: number
        }
        Insert: {
          declared_size_bytes?: number
          expires_at?: string
          finalized_at?: string | null
          id?: string
          media_object_id: string
          owner_id: string
          uploaded_bytes?: number
        }
        Update: {
          declared_size_bytes?: number
          expires_at?: string
          finalized_at?: string | null
          id?: string
          media_object_id?: string
          owner_id?: string
          uploaded_bytes?: number
        }
        Relationships: [
          {
            foreignKeyName: "upload_sessions_media_object_id_fkey"
            columns: ["media_object_id"]
            isOneToOne: false
            referencedRelation: "media_objects"
            referencedColumns: ["id"]
          },
        ]
      }
      user_preferences: {
        Row: {
          default_story_audience: string
          last_seen_visibility: string
          notification_preferences: Json
          read_receipts_enabled: boolean
          story_receipts_enabled: boolean
          user_id: string
        }
        Insert: {
          default_story_audience?: string
          last_seen_visibility?: string
          notification_preferences?: Json
          read_receipts_enabled?: boolean
          story_receipts_enabled?: boolean
          user_id: string
        }
        Update: {
          default_story_audience?: string
          last_seen_visibility?: string
          notification_preferences?: Json
          read_receipts_enabled?: boolean
          story_receipts_enabled?: boolean
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          granted_at: string
          granted_by: string | null
          id: string
          revoked_at: string | null
          role_id: string
          user_id: string
        }
        Insert: {
          granted_at?: string
          granted_by?: string | null
          id?: string
          revoked_at?: string | null
          role_id: string
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          id?: string
          revoked_at?: string | null
          role_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_chat_request: { Args: { _request_id: string }; Returns: undefined }
      add_group_member: {
        Args: { _conversation_id: string; _user_id: string }
        Returns: undefined
      }
      can_access_media: {
        Args: { _media_object_id: string; _user_id: string }
        Returns: boolean
      }
      can_view_story: {
        Args: { _story_id: string; _user_id: string }
        Returns: boolean
      }
      consume_rate_limit: {
        Args: { _max: number; _scope: string }
        Returns: boolean
      }
      create_direct_conversation: {
        Args: { _other_user: string }
        Returns: string
      }
      create_group: {
        Args: { _members: string[]; _title: string }
        Returns: string
      }
      create_group_invite: {
        Args: {
          _conversation_id: string
          _expires_at: string
          _max_uses: number
          _token_hash: string
        }
        Returns: undefined
      }
      has_any_admin_role: { Args: { _user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["admin_role_code"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_quota: { Args: { _bytes: number }; Returns: undefined }
      is_conversation_member: {
        Args: { _conversation_id: string; _user_id: string }
        Returns: boolean
      }
      join_group_by_invite: { Args: { _token: string }; Returns: string }
    }
    Enums: {
      admin_role_code:
        | "super_admin"
        | "security_admin"
        | "support_admin"
        | "moderator"
        | "auditor"
      chat_request_state: "pending" | "accepted" | "declined"
      conversation_kind: "direct" | "group"
      report_state: "open" | "reviewing" | "resolved" | "dismissed"
      upload_state: "pending" | "uploading" | "finalized" | "failed" | "expired"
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
      admin_role_code: [
        "super_admin",
        "security_admin",
        "support_admin",
        "moderator",
        "auditor",
      ],
      chat_request_state: ["pending", "accepted", "declined"],
      conversation_kind: ["direct", "group"],
      report_state: ["open", "reviewing", "resolved", "dismissed"],
      upload_state: ["pending", "uploading", "finalized", "failed", "expired"],
    },
  },
} as const
