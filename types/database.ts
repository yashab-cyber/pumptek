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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      achievements: {
        Row: {
          badge_icon: string
          category: string
          created_at: string
          description: string
          id: string
          name: string
          rule_meta: NonNullable<Json>
          slug: string
        }
        ComputedFields: never
        Insert: {
          badge_icon: string
          category: string
          created_at?: string
          description: string
          id?: string
          name: string
          rule_meta?: NonNullable<Json>
          slug: string
        }
        Update: {
          badge_icon?: string
          category?: string
          created_at?: string
          description?: string
          id?: string
          name?: string
          rule_meta?: NonNullable<Json>
          slug?: string
        }
        Relationships: []
      }
      agreement_approvals: {
        Row: {
          agreement_version_id: string
          approved_at: string
          note: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agreement_version_id: string
          approved_at?: string
          note?: string | null
          user_id: string
        }
        Update: {
          agreement_version_id?: string
          approved_at?: string
          note?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agreement_approvals_agreement_version_id_fkey"
            columns: ["agreement_version_id"]
            isOneToOne: false
            referencedRelation: "agreement_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agreement_approvals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      agreement_versions: {
        Row: {
          additional_agreements: string | null
          author_id: string
          collaboration_id: string
          community_responsibilities: string | null
          conditions: string | null
          created_at: string
          development_responsibilities: string | null
          expected_contributions: string | null
          id: string
          launch_strategy: string | null
          partnership_objective: string
          proposal_description: string
          proposed_responsibilities: string
          proposed_token_allocation: string | null
          revenue_sharing_terms: string | null
          terms_verified_label: string
          timeline: string | null
          version_number: number
        }
        ComputedFields: never
        Insert: {
          additional_agreements?: string | null
          author_id: string
          collaboration_id: string
          community_responsibilities?: string | null
          conditions?: string | null
          created_at?: string
          development_responsibilities?: string | null
          expected_contributions?: string | null
          id?: string
          launch_strategy?: string | null
          partnership_objective: string
          proposal_description: string
          proposed_responsibilities: string
          proposed_token_allocation?: string | null
          revenue_sharing_terms?: string | null
          terms_verified_label?: string
          timeline?: string | null
          version_number: number
        }
        Update: {
          additional_agreements?: string | null
          author_id?: string
          collaboration_id?: string
          community_responsibilities?: string | null
          conditions?: string | null
          created_at?: string
          development_responsibilities?: string | null
          expected_contributions?: string | null
          id?: string
          launch_strategy?: string | null
          partnership_objective?: string
          proposal_description?: string
          proposed_responsibilities?: string
          proposed_token_allocation?: string | null
          revenue_sharing_terms?: string | null
          terms_verified_label?: string
          timeline?: string | null
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "agreement_versions_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agreement_versions_collaboration_id_fkey"
            columns: ["collaboration_id"]
            isOneToOne: false
            referencedRelation: "collaborations"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          after_state: Json | null
          before_state: Json | null
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          ip_hash: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          after_state?: Json | null
          before_state?: Json | null
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          ip_hash?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          after_state?: Json | null
          before_state?: Json | null
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          ip_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      collaboration_activities: {
        Row: {
          action_type: string
          actor_id: string
          collaboration_id: string
          created_at: string
          id: string
          metadata: NonNullable<Json>
          summary: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          actor_id: string
          collaboration_id: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          summary: string
        }
        Update: {
          action_type?: string
          actor_id?: string
          collaboration_id?: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "collaboration_activities_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collaboration_activities_collaboration_id_fkey"
            columns: ["collaboration_id"]
            isOneToOne: false
            referencedRelation: "collaborations"
            referencedColumns: ["id"]
          },
        ]
      }
      collaboration_milestones: {
        Row: {
          collaboration_id: string
          completed_at: string | null
          created_at: string
          description: string | null
          due_date: string | null
          id: string
          owner_user_id: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          collaboration_id: string
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          owner_user_id?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          collaboration_id?: string
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          owner_user_id?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "collaboration_milestones_collaboration_id_fkey"
            columns: ["collaboration_id"]
            isOneToOne: false
            referencedRelation: "collaborations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collaboration_milestones_owner_user_id_fkey"
            columns: ["owner_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      collaboration_participants: {
        Row: {
          collaboration_id: string
          is_required_approver: boolean
          joined_at: string
          public_publication_consent: boolean
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          collaboration_id: string
          is_required_approver?: boolean
          joined_at?: string
          public_publication_consent?: boolean
          role: string
          user_id: string
        }
        Update: {
          collaboration_id?: string
          is_required_approver?: boolean
          joined_at?: string
          public_publication_consent?: boolean
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "collaboration_participants_collaboration_id_fkey"
            columns: ["collaboration_id"]
            isOneToOne: false
            referencedRelation: "collaborations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collaboration_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      collaboration_proposals: {
        Row: {
          collaboration_id: string
          created_at: string
          id: string
          objective: string
          proposer_id: string
          recipient_id: string
          summary: string
        }
        ComputedFields: never
        Insert: {
          collaboration_id: string
          created_at?: string
          id?: string
          objective: string
          proposer_id: string
          recipient_id: string
          summary: string
        }
        Update: {
          collaboration_id?: string
          created_at?: string
          id?: string
          objective?: string
          proposer_id?: string
          recipient_id?: string
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "collaboration_proposals_collaboration_id_fkey"
            columns: ["collaboration_id"]
            isOneToOne: false
            referencedRelation: "collaborations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collaboration_proposals_proposer_id_fkey"
            columns: ["proposer_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collaboration_proposals_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      collaborations: {
        Row: {
          approved_version_id: string | null
          created_at: string
          id: string
          initiator_id: string
          is_public: boolean
          project_id: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_version_id?: string | null
          created_at?: string
          id?: string
          initiator_id: string
          is_public?: boolean
          project_id: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          approved_version_id?: string | null
          created_at?: string
          id?: string
          initiator_id?: string
          is_public?: boolean
          project_id?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "collaborations_approved_version_fk"
            columns: ["approved_version_id"]
            isOneToOne: false
            referencedRelation: "agreement_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collaborations_initiator_id_fkey"
            columns: ["initiator_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collaborations_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          deleted_at: string | null
          discussion_id: string | null
          id: string
          launch_id: string | null
          moderation_status: string
          parent_id: string | null
          project_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          deleted_at?: string | null
          discussion_id?: string | null
          id?: string
          launch_id?: string | null
          moderation_status?: string
          parent_id?: string | null
          project_id?: string | null
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          deleted_at?: string | null
          discussion_id?: string | null
          id?: string
          launch_id?: string | null
          moderation_status?: string
          parent_id?: string | null
          project_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_discussion_id_fkey"
            columns: ["discussion_id"]
            isOneToOne: false
            referencedRelation: "discussions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_launch_id_fkey"
            columns: ["launch_id"]
            isOneToOne: false
            referencedRelation: "token_launches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_participants: {
        Row: {
          conversation_id: string
          is_muted: boolean
          joined_at: string
          last_read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          is_muted?: boolean
          joined_at?: string
          last_read_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          is_muted?: boolean
          joined_at?: string
          last_read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_participants_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          id: string
          last_message_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_message_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          last_message_at?: string
        }
        Relationships: []
      }
      creator_profiles: {
        Row: {
          availability_status: string
          community_links: NonNullable<Json>
          created_at: string
          headline: string | null
          launch_experience_summary: string | null
          open_to_collaborate: boolean
          preferred_categories: string[]
          public_launches_count: number
          search_vector: unknown
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          availability_status?: string
          community_links?: NonNullable<Json>
          created_at?: string
          headline?: string | null
          launch_experience_summary?: string | null
          open_to_collaborate?: boolean
          preferred_categories?: string[]
          public_launches_count?: number
          search_vector?: unknown
          updated_at?: string
          user_id: string
        }
        Update: {
          availability_status?: string
          community_links?: NonNullable<Json>
          created_at?: string
          headline?: string | null
          launch_experience_summary?: string | null
          open_to_collaborate?: boolean
          preferred_categories?: string[]
          public_launches_count?: number
          search_vector?: unknown
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      developer_profiles: {
        Row: {
          availability_status: string
          created_at: string
          experience_level: string
          github_url: string | null
          headline: string | null
          open_to_collaborate: boolean
          portfolio_url: string | null
          preferred_categories: string[]
          search_vector: unknown
          skills: string[]
          tech_stack: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          availability_status?: string
          created_at?: string
          experience_level?: string
          github_url?: string | null
          headline?: string | null
          open_to_collaborate?: boolean
          portfolio_url?: string | null
          preferred_categories?: string[]
          search_vector?: unknown
          skills?: string[]
          tech_stack?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          availability_status?: string
          created_at?: string
          experience_level?: string
          github_url?: string | null
          headline?: string | null
          open_to_collaborate?: boolean
          portfolio_url?: string | null
          preferred_categories?: string[]
          search_vector?: unknown
          skills?: string[]
          tech_stack?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "developer_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      discussion_bookmarks: {
        Row: {
          created_at: string
          discussion_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discussion_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          discussion_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "discussion_bookmarks_discussion_id_fkey"
            columns: ["discussion_id"]
            isOneToOne: false
            referencedRelation: "discussions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discussion_bookmarks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      discussions: {
        Row: {
          author_id: string
          body: string
          category: string
          comments_count: number
          created_at: string
          deleted_at: string | null
          id: string
          is_locked: boolean
          is_pinned: boolean
          launch_id: string | null
          moderation_status: string
          poll_options: Json | null
          project_id: string | null
          reactions_count: number
          search_vector: unknown
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          category?: string
          comments_count?: number
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_locked?: boolean
          is_pinned?: boolean
          launch_id?: string | null
          moderation_status?: string
          poll_options?: Json | null
          project_id?: string | null
          reactions_count?: number
          search_vector?: unknown
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          category?: string
          comments_count?: number
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_locked?: boolean
          is_pinned?: boolean
          launch_id?: string | null
          moderation_status?: string
          poll_options?: Json | null
          project_id?: string | null
          reactions_count?: number
          search_vector?: unknown
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "discussions_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discussions_launch_id_fkey"
            columns: ["launch_id"]
            isOneToOne: false
            referencedRelation: "token_launches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discussions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_flags: {
        Row: {
          config: NonNullable<Json>
          description: string | null
          enabled: boolean
          key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          description?: string | null
          enabled?: boolean
          key: string
          updated_at?: string
        }
        Update: {
          config?: NonNullable<Json>
          description?: string | null
          enabled?: boolean
          key?: string
          updated_at?: string
        }
        Relationships: []
      }
      follows: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      leaderboard_snapshots: {
        Row: {
          category: string
          created_at: string
          id: string
          period: string
          rankings: NonNullable<Json>
          snapshot_date: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          id?: string
          period: string
          rankings?: NonNullable<Json>
          snapshot_date: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          period?: string
          rankings?: NonNullable<Json>
          snapshot_date?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          attachment_type: string | null
          attachment_url: string | null
          body: string
          conversation_id: string
          created_at: string
          deleted_at: string | null
          id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          attachment_type?: string | null
          attachment_url?: string | null
          body: string
          conversation_id: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          sender_id: string
        }
        Update: {
          attachment_type?: string | null
          attachment_url?: string | null
          body?: string
          conversation_id?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          sender_id?: string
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
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "users"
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
          metadata: NonNullable<Json>
          reason: string
          target_id: string
          target_type: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          reason: string
          target_id: string
          target_type: string
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          reason?: string
          target_id?: string
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "moderation_actions_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          href: string | null
          id: string
          metadata: NonNullable<Json>
          read_at: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          href?: string | null
          id?: string
          metadata?: NonNullable<Json>
          read_at?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          href?: string | null
          id?: string
          metadata?: NonNullable<Json>
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_announcements: {
        Row: {
          author_id: string
          body: string
          created_at: string
          ends_at: string | null
          id: string
          is_active: boolean
          severity: string
          starts_at: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          ends_at?: string | null
          id?: string
          is_active?: boolean
          severity?: string
          starts_at?: string
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          ends_at?: string | null
          id?: string
          is_active?: boolean
          severity?: string
          starts_at?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_announcements_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      poll_votes: {
        Row: {
          created_at: string
          discussion_id: string
          option_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discussion_id: string
          option_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          discussion_id?: string
          option_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "poll_votes_discussion_id_fkey"
            columns: ["discussion_id"]
            isOneToOne: false
            referencedRelation: "discussions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "poll_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      project_bookmarks: {
        Row: {
          created_at: string
          project_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          project_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          project_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_bookmarks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_bookmarks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      project_categories: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      project_follows: {
        Row: {
          created_at: string
          project_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          project_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          project_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_follows_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_follows_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      project_milestones: {
        Row: {
          completed_at: string | null
          created_at: string
          description: string | null
          id: string
          project_id: string
          sort_order: number
          status: string
          target_date: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          project_id: string
          sort_order?: number
          status?: string
          target_date?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          project_id?: string
          sort_order?: number
          status?: string
          target_date?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_milestones_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_technologies: {
        Row: {
          project_id: string
          technology: string
        }
        ComputedFields: never
        Insert: {
          project_id: string
          technology: string
        }
        Update: {
          project_id?: string
          technology?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_technologies_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_votes: {
        Row: {
          created_at: string
          project_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          project_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          project_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_votes_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          banner_url: string | null
          bookmarks_count: number
          category_id: string
          collaboration_availability: string
          collaborations_count: number
          comments_count: number
          created_at: string
          deleted_at: string | null
          demo_url: string | null
          description: string
          dev_status: string
          docs_url: string | null
          followers_count: number
          github_url: string | null
          github_verified: boolean
          id: string
          is_featured: boolean
          logo_url: string | null
          moderation_status: string
          name: string
          owner_id: string
          preferred_partnership_type: string | null
          search_vector: unknown
          slug: string
          tagline: string
          tech_stack: string[]
          updated_at: string
          visibility: string
          votes_count: number
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          banner_url?: string | null
          bookmarks_count?: number
          category_id: string
          collaboration_availability?: string
          collaborations_count?: number
          comments_count?: number
          created_at?: string
          deleted_at?: string | null
          demo_url?: string | null
          description: string
          dev_status?: string
          docs_url?: string | null
          followers_count?: number
          github_url?: string | null
          github_verified?: boolean
          id?: string
          is_featured?: boolean
          logo_url?: string | null
          moderation_status?: string
          name: string
          owner_id: string
          preferred_partnership_type?: string | null
          search_vector?: unknown
          slug: string
          tagline: string
          tech_stack?: string[]
          updated_at?: string
          visibility?: string
          votes_count?: number
          website_url?: string | null
        }
        Update: {
          banner_url?: string | null
          bookmarks_count?: number
          category_id?: string
          collaboration_availability?: string
          collaborations_count?: number
          comments_count?: number
          created_at?: string
          deleted_at?: string | null
          demo_url?: string | null
          description?: string
          dev_status?: string
          docs_url?: string | null
          followers_count?: number
          github_url?: string | null
          github_verified?: boolean
          id?: string
          is_featured?: boolean
          logo_url?: string | null
          moderation_status?: string
          name?: string
          owner_id?: string
          preferred_partnership_type?: string | null
          search_vector?: unknown
          slug?: string
          tagline?: string
          tech_stack?: string[]
          updated_at?: string
          visibility?: string
          votes_count?: number
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "projects_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "project_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      reactions: {
        Row: {
          created_at: string
          emoji: string
          id: string
          target_id: string
          target_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji: string
          id?: string
          target_id: string
          target_type: string
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          id?: string
          target_id?: string
          target_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          completed_at: string | null
          created_at: string
          id: string
          referral_code_used: string
          referred_user_id: string
          referrer_id: string
          reward_points: number
          reward_xp: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: string
          referral_code_used: string
          referred_user_id: string
          referrer_id: string
          reward_points?: number
          reward_xp?: number
          status?: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: string
          referral_code_used?: string
          referred_user_id?: string
          referrer_id?: string
          reward_points?: number
          reward_xp?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "referrals_referred_user_id_fkey"
            columns: ["referred_user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          reason: string
          reporter_id: string
          resolution_note: string | null
          resolved_by: string | null
          status: string
          target_id: string
          target_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          reason: string
          reporter_id: string
          resolution_note?: string | null
          resolved_by?: string | null
          status?: string
          target_id: string
          target_type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          reason?: string
          reporter_id?: string
          resolution_note?: string | null
          resolved_by?: string | null
          status?: string
          target_id?: string
          target_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      reputation_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          idempotency_key: string
          metadata: NonNullable<Json>
          points: number
          reversed_by_event_id: string | null
          rule_version: string
          source_id: string | null
          source_type: string
          user_id: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          idempotency_key: string
          metadata?: NonNullable<Json>
          points: number
          reversed_by_event_id?: string | null
          rule_version?: string
          source_id?: string | null
          source_type: string
          user_id: string
          xp: number
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          idempotency_key?: string
          metadata?: NonNullable<Json>
          points?: number
          reversed_by_event_id?: string | null
          rule_version?: string
          source_id?: string | null
          source_type?: string
          user_id?: string
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "reputation_events_reversed_by_event_id_fkey"
            columns: ["reversed_by_event_id"]
            isOneToOne: false
            referencedRelation: "reputation_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reputation_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      reputation_scores: {
        Row: {
          level: number
          monthly_points: number
          total_reputation: number
          total_xp: number
          updated_at: string
          user_id: string
          weekly_points: number
        }
        ComputedFields: never
        Insert: {
          level?: number
          monthly_points?: number
          total_reputation?: number
          total_xp?: number
          updated_at?: string
          user_id: string
          weekly_points?: number
        }
        Update: {
          level?: number
          monthly_points?: number
          total_reputation?: number
          total_xp?: number
          updated_at?: string
          user_id?: string
          weekly_points?: number
        }
        Relationships: [
          {
            foreignKeyName: "reputation_scores_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      token_launches: {
        Row: {
          agreement_confirmed: boolean
          collaboration_id: string | null
          created_at: string
          creator_user_id: string | null
          creator_wallet: string | null
          deleted_at: string | null
          id: string
          is_public: boolean
          launch_date: string | null
          launch_status: string
          mint_address: string | null
          network: string
          project_id: string
          pump_fun_url: string | null
          submitted_by: string
          token_metadata: NonNullable<Json>
          token_name: string
          token_symbol: string
          updated_at: string
          verification_evidence: NonNullable<Json>
          verification_tier: string
        }
        ComputedFields: never
        Insert: {
          agreement_confirmed?: boolean
          collaboration_id?: string | null
          created_at?: string
          creator_user_id?: string | null
          creator_wallet?: string | null
          deleted_at?: string | null
          id?: string
          is_public?: boolean
          launch_date?: string | null
          launch_status?: string
          mint_address?: string | null
          network?: string
          project_id: string
          pump_fun_url?: string | null
          submitted_by: string
          token_metadata?: NonNullable<Json>
          token_name: string
          token_symbol: string
          updated_at?: string
          verification_evidence?: NonNullable<Json>
          verification_tier?: string
        }
        Update: {
          agreement_confirmed?: boolean
          collaboration_id?: string | null
          created_at?: string
          creator_user_id?: string | null
          creator_wallet?: string | null
          deleted_at?: string | null
          id?: string
          is_public?: boolean
          launch_date?: string | null
          launch_status?: string
          mint_address?: string | null
          network?: string
          project_id?: string
          pump_fun_url?: string | null
          submitted_by?: string
          token_metadata?: NonNullable<Json>
          token_name?: string
          token_symbol?: string
          updated_at?: string
          verification_evidence?: NonNullable<Json>
          verification_tier?: string
        }
        Relationships: [
          {
            foreignKeyName: "token_launches_collaboration_id_fkey"
            columns: ["collaboration_id"]
            isOneToOne: false
            referencedRelation: "collaborations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "token_launches_creator_user_id_fkey"
            columns: ["creator_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "token_launches_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "token_launches_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_achievements: {
        Row: {
          achievement_id: string
          awarded_at: string
          evidence: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          achievement_id: string
          awarded_at?: string
          evidence?: NonNullable<Json>
          user_id: string
        }
        Update: {
          achievement_id?: string
          awarded_at?: string
          evidence?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_achievements_achievement_id_fkey"
            columns: ["achievement_id"]
            isOneToOne: false
            referencedRelation: "achievements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_achievements_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          granted_at: string
          granted_by: string | null
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          granted_by?: string | null
          id?: string
          role: string
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          deleted_at: string | null
          display_name: string | null
          github_url: string | null
          github_username: string | null
          github_verified_at: string | null
          id: string
          is_creator: boolean
          is_developer: boolean
          is_suspended: boolean
          is_verified: boolean
          onboarding_completed: boolean
          primary_role: string
          referral_code: string
          referred_by_user_id: string | null
          suspended_until: string | null
          updated_at: string
          username: string | null
          website_url: string | null
          x_url: string | null
          x_username: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          deleted_at?: string | null
          display_name?: string | null
          github_url?: string | null
          github_username?: string | null
          github_verified_at?: string | null
          id: string
          is_creator?: boolean
          is_developer?: boolean
          is_suspended?: boolean
          is_verified?: boolean
          onboarding_completed?: boolean
          primary_role?: string
          referral_code?: string
          referred_by_user_id?: string | null
          suspended_until?: string | null
          updated_at?: string
          username?: string | null
          website_url?: string | null
          x_url?: string | null
          x_username?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          deleted_at?: string | null
          display_name?: string | null
          github_url?: string | null
          github_username?: string | null
          github_verified_at?: string | null
          id?: string
          is_creator?: boolean
          is_developer?: boolean
          is_suspended?: boolean
          is_verified?: boolean
          onboarding_completed?: boolean
          primary_role?: string
          referral_code?: string
          referred_by_user_id?: string | null
          suspended_until?: string | null
          updated_at?: string
          username?: string | null
          website_url?: string | null
          x_url?: string | null
          x_username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "users_referred_by_user_id_fkey"
            columns: ["referred_by_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_verifications: {
        Row: {
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          message: string
          nonce: string
          user_id: string
          wallet_address: string
        }
        ComputedFields: never
        Insert: {
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          message: string
          nonce: string
          user_id: string
          wallet_address: string
        }
        Update: {
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          message?: string
          nonce?: string
          user_id?: string
          wallet_address?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_verifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      wallets: {
        Row: {
          address: string
          chain: string
          created_at: string
          id: string
          is_primary: boolean
          is_public: boolean
          label: string | null
          updated_at: string
          user_id: string
          verification_status: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          address: string
          chain?: string
          created_at?: string
          id?: string
          is_primary?: boolean
          is_public?: boolean
          label?: string | null
          updated_at?: string
          user_id: string
          verification_status?: string
          verified_at?: string | null
        }
        Update: {
          address?: string
          chain?: string
          created_at?: string
          id?: string
          is_primary?: boolean
          is_public?: boolean
          label?: string | null
          updated_at?: string
          user_id?: string
          verification_status?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wallets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_resolve_report: {
        Args: {
          p_report_id: string
          p_resolution_note: string
          p_status: string
        }
        Returns: undefined
      }
      admin_rollback_reputation_event: {
        Args: { p_event_id: string; p_reason: string }
        Returns: string
      }
      approve_agreement_version: {
        Args: {
          p_collaboration_id: string
          p_note?: string
          p_version_id: string
        }
        Returns: string
      }
      claim_referral: { Args: { p_referral_code: string }; Returns: Json }
      create_collaboration_proposal: {
        Args: {
          p_additional_agreements?: string
          p_community_responsibilities?: string
          p_conditions?: string
          p_development_responsibilities?: string
          p_expected_contributions?: string
          p_initiator_role: string
          p_launch_strategy?: string
          p_partnership_objective: string
          p_project_id: string
          p_proposal_description: string
          p_proposed_responsibilities: string
          p_proposed_token_allocation?: string
          p_recipient_id: string
          p_recipient_role: string
          p_revenue_sharing_terms?: string
          p_timeline?: string
          p_title: string
        }
        Returns: string
      }
      get_or_create_direct_conversation: {
        Args: { p_other_user_id: string }
        Returns: string
      }
      set_collaboration_publication_consent: {
        Args: { p_collaboration_id: string; p_consent: boolean }
        Returns: boolean
      }
      submit_agreement_revision: {
        Args: {
          p_additional_agreements?: string
          p_collaboration_id: string
          p_community_responsibilities?: string
          p_conditions?: string
          p_development_responsibilities?: string
          p_expected_contributions?: string
          p_launch_strategy?: string
          p_partnership_objective: string
          p_proposal_description: string
          p_proposed_responsibilities: string
          p_proposed_token_allocation?: string
          p_revenue_sharing_terms?: string
          p_timeline?: string
        }
        Returns: string
      }
      transition_collaboration_status: {
        Args: {
          p_collaboration_id: string
          p_next_status: string
          p_reason?: string
        }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
