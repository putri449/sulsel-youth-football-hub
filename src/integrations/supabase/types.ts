export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      affiliations: {
        Row: {
          created_at: string;
          end_reason: string | null;
          ended_at: string | null;
          id: string;
          organization_id: string;
          player_person_id: string;
          requested_by_person: string;
          review_note: string | null;
          reviewed_by_person: string | null;
          started_at: string | null;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          end_reason?: string | null;
          ended_at?: string | null;
          id?: string;
          organization_id: string;
          player_person_id: string;
          requested_by_person: string;
          review_note?: string | null;
          reviewed_by_person?: string | null;
          started_at?: string | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          end_reason?: string | null;
          ended_at?: string | null;
          id?: string;
          organization_id?: string;
          player_person_id?: string;
          requested_by_person?: string;
          review_note?: string | null;
          reviewed_by_person?: string | null;
          started_at?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "affiliations_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "affiliations_player_person_id_fkey";
            columns: ["player_person_id"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "affiliations_requested_by_person_fkey";
            columns: ["requested_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "affiliations_reviewed_by_person_fkey";
            columns: ["reviewed_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
        ];
      };
      age_groups: {
        Row: {
          code: string;
          id: string;
          max_age: number;
          name: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          id?: string;
          max_age: number;
          name: string;
          sort_order?: number;
        };
        Update: {
          code?: string;
          id?: string;
          max_age?: number;
          name?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      audit_logs: {
        Row: {
          action: string;
          actor_account_id: string | null;
          actor_name: string | null;
          actor_person_id: string | null;
          context: NonNullable<Json>;
          created_at: string;
          id: number;
          organization_id: string | null;
          outcome: string;
          resource_id: string | null;
          resource_type: string;
          subject_person_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_account_id?: string | null;
          actor_name?: string | null;
          actor_person_id?: string | null;
          context?: NonNullable<Json>;
          created_at?: string;
          id?: never;
          organization_id?: string | null;
          outcome?: string;
          resource_id?: string | null;
          resource_type: string;
          subject_person_id?: string | null;
        };
        Update: {
          action?: string;
          actor_account_id?: string | null;
          actor_name?: string | null;
          actor_person_id?: string | null;
          context?: NonNullable<Json>;
          created_at?: string;
          id?: never;
          organization_id?: string | null;
          outcome?: string;
          resource_id?: string | null;
          resource_type?: string;
          subject_person_id?: string | null;
        };
        Relationships: [];
      };
      coach_profiles: {
        Row: {
          bio: string | null;
          claimed_license: string | null;
          created_at: string;
          experience_years: number | null;
          id: string;
          person_id: string;
          specialization: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          bio?: string | null;
          claimed_license?: string | null;
          created_at?: string;
          experience_years?: number | null;
          id?: string;
          person_id: string;
          specialization?: string | null;
          updated_at?: string;
        };
        Update: {
          bio?: string | null;
          claimed_license?: string | null;
          created_at?: string;
          experience_years?: number | null;
          id?: string;
          person_id?: string;
          specialization?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "coach_profiles_person_id_fkey";
            columns: ["person_id"];
            isOneToOne: true;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
        ];
      };
      competition_categories: {
        Row: {
          age_group_id: string;
          competition_id: string;
          created_at: string;
          cutoff_date: string;
          fee_amount: number;
          format: string;
          id: string;
          max_teams: number;
          min_players: number;
        };
        ComputedFields: never;
        Insert: {
          age_group_id: string;
          competition_id: string;
          created_at?: string;
          cutoff_date: string;
          fee_amount?: number;
          format?: string;
          id?: string;
          max_teams?: number;
          min_players?: number;
        };
        Update: {
          age_group_id?: string;
          competition_id?: string;
          created_at?: string;
          cutoff_date?: string;
          fee_amount?: number;
          format?: string;
          id?: string;
          max_teams?: number;
          min_players?: number;
        };
        Relationships: [
          {
            foreignKeyName: "competition_categories_age_group_id_fkey";
            columns: ["age_group_id"];
            isOneToOne: false;
            referencedRelation: "age_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "competition_categories_competition_id_fkey";
            columns: ["competition_id"];
            isOneToOne: false;
            referencedRelation: "competitions";
            referencedColumns: ["id"];
          },
        ];
      };
      competition_registrations: {
        Row: {
          category_id: string;
          competition_id: string;
          created_at: string;
          decision_note: string | null;
          eligibility_ok: boolean;
          id: string;
          organization_id: string;
          reviewed_at: string | null;
          reviewed_by_person: string | null;
          roster_snapshot: NonNullable<Json>;
          status: string;
          submitted_by_person: string;
          team_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          competition_id: string;
          created_at?: string;
          decision_note?: string | null;
          eligibility_ok?: boolean;
          id?: string;
          organization_id: string;
          reviewed_at?: string | null;
          reviewed_by_person?: string | null;
          roster_snapshot?: NonNullable<Json>;
          status?: string;
          submitted_by_person: string;
          team_id: string;
          updated_at?: string;
        };
        Update: {
          category_id?: string;
          competition_id?: string;
          created_at?: string;
          decision_note?: string | null;
          eligibility_ok?: boolean;
          id?: string;
          organization_id?: string;
          reviewed_at?: string | null;
          reviewed_by_person?: string | null;
          roster_snapshot?: NonNullable<Json>;
          status?: string;
          submitted_by_person?: string;
          team_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "competition_registrations_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "competition_categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "competition_registrations_competition_id_fkey";
            columns: ["competition_id"];
            isOneToOne: false;
            referencedRelation: "competitions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "competition_registrations_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "competition_registrations_reviewed_by_person_fkey";
            columns: ["reviewed_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "competition_registrations_submitted_by_person_fkey";
            columns: ["submitted_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "competition_registrations_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      competitions: {
        Row: {
          created_at: string;
          created_by_person: string;
          description: string | null;
          end_date: string;
          id: string;
          location: string | null;
          name: string;
          organization_id: string;
          points_draw: number;
          points_win: number;
          regency: string;
          regulation_text: string | null;
          regulation_version: number;
          rules_confirmed: boolean;
          start_date: string;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by_person: string;
          description?: string | null;
          end_date: string;
          id?: string;
          location?: string | null;
          name: string;
          organization_id: string;
          points_draw?: number;
          points_win?: number;
          regency: string;
          regulation_text?: string | null;
          regulation_version?: number;
          rules_confirmed?: boolean;
          start_date: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by_person?: string;
          description?: string | null;
          end_date?: string;
          id?: string;
          location?: string | null;
          name?: string;
          organization_id?: string;
          points_draw?: number;
          points_win?: number;
          regency?: string;
          regulation_text?: string | null;
          regulation_version?: number;
          rules_confirmed?: boolean;
          start_date?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "competitions_created_by_person_fkey";
            columns: ["created_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "competitions_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      consent_history: {
        Row: {
          actor_authority: string | null;
          actor_person_id: string | null;
          consent_record_id: string;
          created_at: string;
          from_status: string | null;
          id: number;
          notice_version: string;
          player_person_id: string;
          purpose_code: string;
          to_status: string;
        };
        ComputedFields: never;
        Insert: {
          actor_authority?: string | null;
          actor_person_id?: string | null;
          consent_record_id: string;
          created_at?: string;
          from_status?: string | null;
          id?: never;
          notice_version: string;
          player_person_id: string;
          purpose_code: string;
          to_status: string;
        };
        Update: {
          actor_authority?: string | null;
          actor_person_id?: string | null;
          consent_record_id?: string;
          created_at?: string;
          from_status?: string | null;
          id?: never;
          notice_version?: string;
          player_person_id?: string;
          purpose_code?: string;
          to_status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "consent_history_actor_person_id_fkey";
            columns: ["actor_person_id"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "consent_history_consent_record_id_fkey";
            columns: ["consent_record_id"];
            isOneToOne: false;
            referencedRelation: "consent_records";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "consent_history_player_person_id_fkey";
            columns: ["player_person_id"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
        ];
      };
      consent_purposes: {
        Row: {
          code: string;
          description: string;
          is_required: boolean;
          name: string;
          notice_version: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          description: string;
          is_required?: boolean;
          name: string;
          notice_version: string;
          sort_order?: number;
        };
        Update: {
          code?: string;
          description?: string;
          is_required?: boolean;
          name?: string;
          notice_version?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      consent_records: {
        Row: {
          created_at: string;
          decided_at: string | null;
          decided_by_person: string | null;
          id: string;
          notice_version: string;
          player_person_id: string;
          purpose_code: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          decided_at?: string | null;
          decided_by_person?: string | null;
          id?: string;
          notice_version: string;
          player_person_id: string;
          purpose_code: string;
          status?: string;
        };
        Update: {
          created_at?: string;
          decided_at?: string | null;
          decided_by_person?: string | null;
          id?: string;
          notice_version?: string;
          player_person_id?: string;
          purpose_code?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "consent_records_decided_by_person_fkey";
            columns: ["decided_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "consent_records_player_person_id_fkey";
            columns: ["player_person_id"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "consent_records_purpose_code_fkey";
            columns: ["purpose_code"];
            isOneToOne: false;
            referencedRelation: "consent_purposes";
            referencedColumns: ["code"];
          },
        ];
      };
      correction_requests: {
        Row: {
          case_number: string;
          created_at: string;
          current_value: string | null;
          field_name: string;
          id: string;
          proposed_value: string;
          reason: string;
          requester_account_id: string;
          requester_person_id: string;
          review_note: string | null;
          reviewed_at: string | null;
          reviewed_by_person: string | null;
          status: string;
          subject_id: string;
          subject_type: string;
        };
        ComputedFields: never;
        Insert: {
          case_number: string;
          created_at?: string;
          current_value?: string | null;
          field_name: string;
          id?: string;
          proposed_value: string;
          reason: string;
          requester_account_id: string;
          requester_person_id: string;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by_person?: string | null;
          status?: string;
          subject_id: string;
          subject_type: string;
        };
        Update: {
          case_number?: string;
          created_at?: string;
          current_value?: string | null;
          field_name?: string;
          id?: string;
          proposed_value?: string;
          reason?: string;
          requester_account_id?: string;
          requester_person_id?: string;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by_person?: string | null;
          status?: string;
          subject_id?: string;
          subject_type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "correction_requests_requester_person_id_fkey";
            columns: ["requester_person_id"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "correction_requests_reviewed_by_person_fkey";
            columns: ["reviewed_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
        ];
      };
      development_notes: {
        Row: {
          author_person_id: string;
          created_at: string;
          focus: string | null;
          id: string;
          observation: string;
          organization_id: string;
          player_person_id: string;
          team_id: string;
        };
        ComputedFields: never;
        Insert: {
          author_person_id: string;
          created_at?: string;
          focus?: string | null;
          id?: string;
          observation: string;
          organization_id: string;
          player_person_id: string;
          team_id: string;
        };
        Update: {
          author_person_id?: string;
          created_at?: string;
          focus?: string | null;
          id?: string;
          observation?: string;
          organization_id?: string;
          player_person_id?: string;
          team_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "development_notes_author_person_id_fkey";
            columns: ["author_person_id"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "development_notes_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "development_notes_player_person_id_fkey";
            columns: ["player_person_id"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "development_notes_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      documents: {
        Row: {
          created_at: string;
          doc_type: string;
          expires_on: string | null;
          id: string;
          issued_on: string | null;
          issuer: string | null;
          mime_type: string | null;
          organization_id: string | null;
          owner_account_id: string;
          owner_person_id: string;
          review_note: string | null;
          reviewed_at: string | null;
          reviewed_by_person: string | null;
          size_bytes: number | null;
          status: string;
          storage_path: string;
          subject_id: string;
          subject_type: string;
          title: string;
          verification_source: string | null;
          _can_read_document: boolean | null;
        };
        ComputedFields: "_can_read_document";
        Insert: {
          created_at?: string;
          doc_type: string;
          expires_on?: string | null;
          id?: string;
          issued_on?: string | null;
          issuer?: string | null;
          mime_type?: string | null;
          organization_id?: string | null;
          owner_account_id: string;
          owner_person_id: string;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by_person?: string | null;
          size_bytes?: number | null;
          status?: string;
          storage_path: string;
          subject_id: string;
          subject_type: string;
          title: string;
          verification_source?: string | null;
        };
        Update: {
          created_at?: string;
          doc_type?: string;
          expires_on?: string | null;
          id?: string;
          issued_on?: string | null;
          issuer?: string | null;
          mime_type?: string | null;
          organization_id?: string | null;
          owner_account_id?: string;
          owner_person_id?: string;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by_person?: string | null;
          size_bytes?: number | null;
          status?: string;
          storage_path?: string;
          subject_id?: string;
          subject_type?: string;
          title?: string;
          verification_source?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "documents_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "documents_owner_person_id_fkey";
            columns: ["owner_person_id"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "documents_reviewed_by_person_fkey";
            columns: ["reviewed_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
        ];
      };
      guardian_relationships: {
        Row: {
          created_at: string;
          guardian_person_id: string;
          id: string;
          is_creator: boolean;
          player_person_id: string;
          relation_type: string;
          review_note: string | null;
          status: string;
          updated_at: string;
          verification_source: string | null;
          verified_at: string | null;
          verified_by_person: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          guardian_person_id: string;
          id?: string;
          is_creator?: boolean;
          player_person_id: string;
          relation_type: string;
          review_note?: string | null;
          status?: string;
          updated_at?: string;
          verification_source?: string | null;
          verified_at?: string | null;
          verified_by_person?: string | null;
        };
        Update: {
          created_at?: string;
          guardian_person_id?: string;
          id?: string;
          is_creator?: boolean;
          player_person_id?: string;
          relation_type?: string;
          review_note?: string | null;
          status?: string;
          updated_at?: string;
          verification_source?: string | null;
          verified_at?: string | null;
          verified_by_person?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "guardian_relationships_guardian_person_id_fkey";
            columns: ["guardian_person_id"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "guardian_relationships_player_person_id_fkey";
            columns: ["player_person_id"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "guardian_relationships_verified_by_person_fkey";
            columns: ["verified_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
        ];
      };
      invoices: {
        Row: {
          amount: number;
          created_at: string;
          description: string;
          due_date: string;
          id: string;
          issuer_organization_id: string;
          marked_by_person: string | null;
          number: string;
          paid_at: string | null;
          payer_organization_id: string;
          payment_method: string | null;
          payment_reference: string | null;
          registration_id: string | null;
          status: string;
          status_note: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          description: string;
          due_date: string;
          id?: string;
          issuer_organization_id: string;
          marked_by_person?: string | null;
          number: string;
          paid_at?: string | null;
          payer_organization_id: string;
          payment_method?: string | null;
          payment_reference?: string | null;
          registration_id?: string | null;
          status?: string;
          status_note?: string | null;
          updated_at?: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          description?: string;
          due_date?: string;
          id?: string;
          issuer_organization_id?: string;
          marked_by_person?: string | null;
          number?: string;
          paid_at?: string | null;
          payer_organization_id?: string;
          payment_method?: string | null;
          payment_reference?: string | null;
          registration_id?: string | null;
          status?: string;
          status_note?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "invoices_issuer_organization_id_fkey";
            columns: ["issuer_organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoices_marked_by_person_fkey";
            columns: ["marked_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoices_payer_organization_id_fkey";
            columns: ["payer_organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoices_registration_id_fkey";
            columns: ["registration_id"];
            isOneToOne: false;
            referencedRelation: "competition_registrations";
            referencedColumns: ["id"];
          },
        ];
      };
      match_events: {
        Row: {
          created_at: string;
          id: string;
          jersey_number: number | null;
          kind: string;
          match_id: string;
          minute: number | null;
          note: string | null;
          recorded_by_person: string;
          side: string;
          void_reason: string | null;
          voided: boolean;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          jersey_number?: number | null;
          kind: string;
          match_id: string;
          minute?: number | null;
          note?: string | null;
          recorded_by_person: string;
          side: string;
          void_reason?: string | null;
          voided?: boolean;
        };
        Update: {
          created_at?: string;
          id?: string;
          jersey_number?: number | null;
          kind?: string;
          match_id?: string;
          minute?: number | null;
          note?: string | null;
          recorded_by_person?: string;
          side?: string;
          void_reason?: string | null;
          voided?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "match_events_match_id_fkey";
            columns: ["match_id"];
            isOneToOne: false;
            referencedRelation: "matches";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_events_recorded_by_person_fkey";
            columns: ["recorded_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
        ];
      };
      match_officials: {
        Row: {
          assigned_by_person: string;
          created_at: string;
          id: string;
          match_id: string;
          person_id: string;
          responded_at: string | null;
          role: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          assigned_by_person: string;
          created_at?: string;
          id?: string;
          match_id: string;
          person_id: string;
          responded_at?: string | null;
          role: string;
          status?: string;
        };
        Update: {
          assigned_by_person?: string;
          created_at?: string;
          id?: string;
          match_id?: string;
          person_id?: string;
          responded_at?: string | null;
          role?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "match_officials_assigned_by_person_fkey";
            columns: ["assigned_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_officials_match_id_fkey";
            columns: ["match_id"];
            isOneToOne: false;
            referencedRelation: "matches";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_officials_person_id_fkey";
            columns: ["person_id"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
        ];
      };
      match_reports: {
        Row: {
          created_at: string;
          id: string;
          incidents: string | null;
          match_id: string;
          review_note: string | null;
          reviewed_at: string | null;
          reviewed_by_person: string | null;
          status: string;
          submitted_by_person: string;
          summary: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          incidents?: string | null;
          match_id: string;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by_person?: string | null;
          status?: string;
          submitted_by_person: string;
          summary: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          incidents?: string | null;
          match_id?: string;
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by_person?: string | null;
          status?: string;
          submitted_by_person?: string;
          summary?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "match_reports_match_id_fkey";
            columns: ["match_id"];
            isOneToOne: true;
            referencedRelation: "matches";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_reports_reviewed_by_person_fkey";
            columns: ["reviewed_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_reports_submitted_by_person_fkey";
            columns: ["submitted_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
        ];
      };
      matches: {
        Row: {
          away_registration_id: string;
          away_score: number;
          category_id: string;
          change_note: string | null;
          competition_id: string;
          created_at: string;
          finished_at: string | null;
          home_registration_id: string;
          home_score: number;
          id: string;
          round_label: string;
          scheduled_at: string;
          started_at: string | null;
          status: string;
          updated_at: string;
          validated_at: string | null;
          validated_by_person: string | null;
          venue_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          away_registration_id: string;
          away_score?: number;
          category_id: string;
          change_note?: string | null;
          competition_id: string;
          created_at?: string;
          finished_at?: string | null;
          home_registration_id: string;
          home_score?: number;
          id?: string;
          round_label?: string;
          scheduled_at: string;
          started_at?: string | null;
          status?: string;
          updated_at?: string;
          validated_at?: string | null;
          validated_by_person?: string | null;
          venue_id?: string | null;
        };
        Update: {
          away_registration_id?: string;
          away_score?: number;
          category_id?: string;
          change_note?: string | null;
          competition_id?: string;
          created_at?: string;
          finished_at?: string | null;
          home_registration_id?: string;
          home_score?: number;
          id?: string;
          round_label?: string;
          scheduled_at?: string;
          started_at?: string | null;
          status?: string;
          updated_at?: string;
          validated_at?: string | null;
          validated_by_person?: string | null;
          venue_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "matches_away_registration_id_fkey";
            columns: ["away_registration_id"];
            isOneToOne: false;
            referencedRelation: "competition_registrations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matches_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "competition_categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matches_competition_id_fkey";
            columns: ["competition_id"];
            isOneToOne: false;
            referencedRelation: "competitions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matches_home_registration_id_fkey";
            columns: ["home_registration_id"];
            isOneToOne: false;
            referencedRelation: "competition_registrations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matches_validated_by_person_fkey";
            columns: ["validated_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matches_venue_id_fkey";
            columns: ["venue_id"];
            isOneToOne: false;
            referencedRelation: "venues";
            referencedColumns: ["id"];
          },
        ];
      };
      memberships: {
        Row: {
          created_at: string;
          end_reason: string | null;
          ended_at: string | null;
          id: string;
          invited_by_person: string | null;
          organization_id: string;
          person_id: string;
          role: string;
          status: string;
          valid_from: string;
          valid_until: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          end_reason?: string | null;
          ended_at?: string | null;
          id?: string;
          invited_by_person?: string | null;
          organization_id: string;
          person_id: string;
          role: string;
          status?: string;
          valid_from?: string;
          valid_until?: string | null;
        };
        Update: {
          created_at?: string;
          end_reason?: string | null;
          ended_at?: string | null;
          id?: string;
          invited_by_person?: string | null;
          organization_id?: string;
          person_id?: string;
          role?: string;
          status?: string;
          valid_from?: string;
          valid_until?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "memberships_invited_by_person_fkey";
            columns: ["invited_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "memberships_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "memberships_person_id_fkey";
            columns: ["person_id"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          body: string | null;
          created_at: string;
          id: string;
          kind: string;
          link: string | null;
          read_at: string | null;
          recipient_account_id: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          body?: string | null;
          created_at?: string;
          id?: string;
          kind: string;
          link?: string | null;
          read_at?: string | null;
          recipient_account_id: string;
          title: string;
        };
        Update: {
          body?: string | null;
          created_at?: string;
          id?: string;
          kind?: string;
          link?: string | null;
          read_at?: string | null;
          recipient_account_id?: string;
          title?: string;
        };
        Relationships: [];
      };
      organization_reviews: {
        Row: {
          actor_person_id: string | null;
          created_at: string;
          from_status: string | null;
          id: number;
          note: string | null;
          organization_id: string;
          to_status: string;
        };
        ComputedFields: never;
        Insert: {
          actor_person_id?: string | null;
          created_at?: string;
          from_status?: string | null;
          id?: never;
          note?: string | null;
          organization_id: string;
          to_status: string;
        };
        Update: {
          actor_person_id?: string | null;
          created_at?: string;
          from_status?: string | null;
          id?: never;
          note?: string | null;
          organization_id?: string;
          to_status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "organization_reviews_actor_person_id_fkey";
            columns: ["actor_person_id"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "organization_reviews_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      organizations: {
        Row: {
          address: string | null;
          contact_email: string | null;
          contact_phone: string | null;
          created_at: string;
          created_by_person: string;
          description: string | null;
          id: string;
          name: string;
          org_type: string;
          regency: string;
          status: string;
          status_note: string | null;
          submitted_at: string | null;
          updated_at: string;
          verified_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          contact_email?: string | null;
          contact_phone?: string | null;
          created_at?: string;
          created_by_person: string;
          description?: string | null;
          id?: string;
          name: string;
          org_type: string;
          regency: string;
          status?: string;
          status_note?: string | null;
          submitted_at?: string | null;
          updated_at?: string;
          verified_at?: string | null;
        };
        Update: {
          address?: string | null;
          contact_email?: string | null;
          contact_phone?: string | null;
          created_at?: string;
          created_by_person?: string;
          description?: string | null;
          id?: string;
          name?: string;
          org_type?: string;
          regency?: string;
          status?: string;
          status_note?: string | null;
          submitted_at?: string | null;
          updated_at?: string;
          verified_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "organizations_created_by_person_fkey";
            columns: ["created_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
        ];
      };
      persons: {
        Row: {
          account_id: string | null;
          birth_date: string | null;
          created_at: string;
          created_by_account: string | null;
          email: string | null;
          full_name: string;
          gender: string | null;
          id: string;
          is_minor: boolean;
          phone: string | null;
          regency: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          account_id?: string | null;
          birth_date?: string | null;
          created_at?: string;
          created_by_account?: string | null;
          email?: string | null;
          full_name: string;
          gender?: string | null;
          id?: string;
          is_minor?: boolean;
          phone?: string | null;
          regency?: string | null;
          updated_at?: string;
        };
        Update: {
          account_id?: string | null;
          birth_date?: string | null;
          created_at?: string;
          created_by_account?: string | null;
          email?: string | null;
          full_name?: string;
          gender?: string | null;
          id?: string;
          is_minor?: boolean;
          phone?: string | null;
          regency?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      platform_role_invites: {
        Row: {
          claimed_at: string | null;
          created_at: string;
          created_by_account: string | null;
          email: string;
          id: string;
          reason: string | null;
          role: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          claimed_at?: string | null;
          created_at?: string;
          created_by_account?: string | null;
          email: string;
          id?: string;
          reason?: string | null;
          role: string;
          status?: string;
        };
        Update: {
          claimed_at?: string | null;
          created_at?: string;
          created_by_account?: string | null;
          email?: string;
          id?: string;
          reason?: string | null;
          role?: string;
          status?: string;
        };
        Relationships: [];
      };
      player_profiles: {
        Row: {
          created_at: string;
          dominant_foot: string | null;
          football_id: string;
          id: string;
          person_id: string;
          position: string | null;
          updated_at: string;
          visibility: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          dominant_foot?: string | null;
          football_id: string;
          id?: string;
          person_id: string;
          position?: string | null;
          updated_at?: string;
          visibility?: string;
        };
        Update: {
          created_at?: string;
          dominant_foot?: string | null;
          football_id?: string;
          id?: string;
          person_id?: string;
          position?: string | null;
          updated_at?: string;
          visibility?: string;
        };
        Relationships: [
          {
            foreignKeyName: "player_profiles_person_id_fkey";
            columns: ["person_id"];
            isOneToOne: true;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
        ];
      };
      privacy_requests: {
        Row: {
          case_number: string;
          created_at: string;
          description: string;
          due_at: string;
          handled_by_person: string | null;
          id: string;
          request_type: string;
          requester_account_id: string;
          requester_person_id: string;
          resolution: string | null;
          status: string;
          subject_person_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          case_number: string;
          created_at?: string;
          description: string;
          due_at?: string;
          handled_by_person?: string | null;
          id?: string;
          request_type: string;
          requester_account_id: string;
          requester_person_id: string;
          resolution?: string | null;
          status?: string;
          subject_person_id: string;
          updated_at?: string;
        };
        Update: {
          case_number?: string;
          created_at?: string;
          description?: string;
          due_at?: string;
          handled_by_person?: string | null;
          id?: string;
          request_type?: string;
          requester_account_id?: string;
          requester_person_id?: string;
          resolution?: string | null;
          status?: string;
          subject_person_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "privacy_requests_handled_by_person_fkey";
            columns: ["handled_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "privacy_requests_requester_person_id_fkey";
            columns: ["requester_person_id"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "privacy_requests_subject_person_id_fkey";
            columns: ["subject_person_id"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
        ];
      };
      role_assignments: {
        Row: {
          account_id: string;
          created_at: string;
          granted_by_account: string | null;
          id: string;
          reason: string | null;
          revoke_reason: string | null;
          revoked_at: string | null;
          revoked_by_account: string | null;
          role: string;
          status: string;
          valid_until: string | null;
        };
        ComputedFields: never;
        Insert: {
          account_id: string;
          created_at?: string;
          granted_by_account?: string | null;
          id?: string;
          reason?: string | null;
          revoke_reason?: string | null;
          revoked_at?: string | null;
          revoked_by_account?: string | null;
          role: string;
          status?: string;
          valid_until?: string | null;
        };
        Update: {
          account_id?: string;
          created_at?: string;
          granted_by_account?: string | null;
          id?: string;
          reason?: string | null;
          revoke_reason?: string | null;
          revoked_at?: string | null;
          revoked_by_account?: string | null;
          role?: string;
          status?: string;
          valid_until?: string | null;
        };
        Relationships: [];
      };
      roster_entries: {
        Row: {
          added_by_person: string | null;
          created_at: string;
          end_reason: string | null;
          id: string;
          jersey_number: number | null;
          organization_id: string;
          player_person_id: string;
          status: string;
          team_id: string;
          valid_from: string;
          valid_until: string | null;
        };
        ComputedFields: never;
        Insert: {
          added_by_person?: string | null;
          created_at?: string;
          end_reason?: string | null;
          id?: string;
          jersey_number?: number | null;
          organization_id: string;
          player_person_id: string;
          status?: string;
          team_id: string;
          valid_from?: string;
          valid_until?: string | null;
        };
        Update: {
          added_by_person?: string | null;
          created_at?: string;
          end_reason?: string | null;
          id?: string;
          jersey_number?: number | null;
          organization_id?: string;
          player_person_id?: string;
          status?: string;
          team_id?: string;
          valid_from?: string;
          valid_until?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "roster_entries_added_by_person_fkey";
            columns: ["added_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "roster_entries_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "roster_entries_player_person_id_fkey";
            columns: ["player_person_id"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "roster_entries_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      safeguarding_reports: {
        Row: {
          case_number: string;
          category: string;
          created_at: string;
          description: string;
          handled_by_person: string | null;
          id: string;
          organization_id: string | null;
          reporter_account_id: string;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          case_number: string;
          category: string;
          created_at?: string;
          description: string;
          handled_by_person?: string | null;
          id?: string;
          organization_id?: string | null;
          reporter_account_id: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          case_number?: string;
          category?: string;
          created_at?: string;
          description?: string;
          handled_by_person?: string | null;
          id?: string;
          organization_id?: string | null;
          reporter_account_id?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "safeguarding_reports_handled_by_person_fkey";
            columns: ["handled_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "safeguarding_reports_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      scouting_access: {
        Row: {
          created_at: string;
          decided_at: string | null;
          decided_by_person: string | null;
          expires_at: string | null;
          id: string;
          player_person_id: string;
          proposed_by_person: string;
          request_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          decided_at?: string | null;
          decided_by_person?: string | null;
          expires_at?: string | null;
          id?: string;
          player_person_id: string;
          proposed_by_person: string;
          request_id: string;
          status?: string;
        };
        Update: {
          created_at?: string;
          decided_at?: string | null;
          decided_by_person?: string | null;
          expires_at?: string | null;
          id?: string;
          player_person_id?: string;
          proposed_by_person?: string;
          request_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "scouting_access_decided_by_person_fkey";
            columns: ["decided_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "scouting_access_player_person_id_fkey";
            columns: ["player_person_id"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "scouting_access_proposed_by_person_fkey";
            columns: ["proposed_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "scouting_access_request_id_fkey";
            columns: ["request_id"];
            isOneToOne: false;
            referencedRelation: "scouting_requests";
            referencedColumns: ["id"];
          },
        ];
      };
      scouting_requests: {
        Row: {
          created_at: string;
          id: string;
          organization_id: string;
          purpose: string;
          review_note: string | null;
          reviewed_by_person: string | null;
          scout_person_id: string;
          status: string;
          updated_at: string;
          valid_days: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          organization_id: string;
          purpose: string;
          review_note?: string | null;
          reviewed_by_person?: string | null;
          scout_person_id: string;
          status?: string;
          updated_at?: string;
          valid_days: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          organization_id?: string;
          purpose?: string;
          review_note?: string | null;
          reviewed_by_person?: string | null;
          scout_person_id?: string;
          status?: string;
          updated_at?: string;
          valid_days?: number;
        };
        Relationships: [
          {
            foreignKeyName: "scouting_requests_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "scouting_requests_reviewed_by_person_fkey";
            columns: ["reviewed_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "scouting_requests_scout_person_id_fkey";
            columns: ["scout_person_id"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
        ];
      };
      staff_assignments: {
        Row: {
          created_at: string;
          ended_at: string | null;
          id: string;
          organization_id: string;
          person_id: string;
          role: string;
          status: string;
          team_id: string;
          valid_from: string;
          valid_until: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          ended_at?: string | null;
          id?: string;
          organization_id: string;
          person_id: string;
          role: string;
          status?: string;
          team_id: string;
          valid_from?: string;
          valid_until?: string | null;
        };
        Update: {
          created_at?: string;
          ended_at?: string | null;
          id?: string;
          organization_id?: string;
          person_id?: string;
          role?: string;
          status?: string;
          team_id?: string;
          valid_from?: string;
          valid_until?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "staff_assignments_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "staff_assignments_person_id_fkey";
            columns: ["person_id"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "staff_assignments_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      staff_invitations: {
        Row: {
          created_at: string;
          email: string;
          expires_at: string;
          id: string;
          invited_by_person: string;
          organization_id: string;
          responded_at: string | null;
          role: string;
          status: string;
          team_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email: string;
          expires_at?: string;
          id?: string;
          invited_by_person: string;
          organization_id: string;
          responded_at?: string | null;
          role: string;
          status?: string;
          team_id?: string | null;
        };
        Update: {
          created_at?: string;
          email?: string;
          expires_at?: string;
          id?: string;
          invited_by_person?: string;
          organization_id?: string;
          responded_at?: string | null;
          role?: string;
          status?: string;
          team_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "staff_invitations_invited_by_person_fkey";
            columns: ["invited_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "staff_invitations_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "staff_invitations_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      teams: {
        Row: {
          age_group_id: string;
          created_at: string;
          id: string;
          name: string;
          organization_id: string;
          season_year: number;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          age_group_id: string;
          created_at?: string;
          id?: string;
          name: string;
          organization_id: string;
          season_year: number;
          status?: string;
          updated_at?: string;
        };
        Update: {
          age_group_id?: string;
          created_at?: string;
          id?: string;
          name?: string;
          organization_id?: string;
          season_year?: number;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "teams_age_group_id_fkey";
            columns: ["age_group_id"];
            isOneToOne: false;
            referencedRelation: "age_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "teams_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      training_attendance: {
        Row: {
          id: string;
          player_person_id: string;
          recorded_by_person: string;
          session_id: string;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          player_person_id: string;
          recorded_by_person: string;
          session_id: string;
          status: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          player_person_id?: string;
          recorded_by_person?: string;
          session_id?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "training_attendance_player_person_id_fkey";
            columns: ["player_person_id"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "training_attendance_recorded_by_person_fkey";
            columns: ["recorded_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "training_attendance_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "training_sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      training_sessions: {
        Row: {
          created_at: string;
          created_by_person: string;
          focus: string | null;
          id: string;
          location: string | null;
          notes: string | null;
          organization_id: string;
          scheduled_at: string;
          status: string;
          team_id: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by_person: string;
          focus?: string | null;
          id?: string;
          location?: string | null;
          notes?: string | null;
          organization_id: string;
          scheduled_at: string;
          status?: string;
          team_id: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by_person?: string;
          focus?: string | null;
          id?: string;
          location?: string | null;
          notes?: string | null;
          organization_id?: string;
          scheduled_at?: string;
          status?: string;
          team_id?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "training_sessions_created_by_person_fkey";
            columns: ["created_by_person"];
            isOneToOne: false;
            referencedRelation: "persons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "training_sessions_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "training_sessions_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      venues: {
        Row: {
          address: string | null;
          created_at: string;
          id: string;
          name: string;
          organization_id: string;
          regency: string | null;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          created_at?: string;
          id?: string;
          name: string;
          organization_id: string;
          regency?: string | null;
        };
        Update: {
          address?: string | null;
          created_at?: string;
          id?: string;
          name?: string;
          organization_id?: string;
          regency?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "venues_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      _active_org_admin: { Args: { _org: string }; Returns: boolean };
      _age_on: { Args: { _dob: string; _on: string }; Returns: number };
      _audit: {
        Args: {
          _action: string;
          _ctx?: Json;
          _org: string;
          _rid: string;
          _rtype: string;
          _subject: string;
        };
        Returns: undefined;
      };
      _can_read_document: {
        Args: {
          _d: Omit<
            Database["public"]["Tables"]["documents"]["Row"],
            Database["public"]["Tables"]["documents"]["ComputedFields"]
          >;
        };
        Returns: boolean;
      };
      _comp_manager: { Args: { _competition: string }; Returns: boolean };
      _competition_player_active: {
        Args: { _player: string };
        Returns: boolean;
      };
      _eligibility_snapshot: {
        Args: { _category: string; _team: string };
        Returns: Json;
      };
      _gen_football_id: { Args: Record<PropertyKey, never>; Returns: string };
      _match_conflict: {
        Args: {
          _at: string;
          _away: string;
          _home: string;
          _skip: string;
          _venue: string;
        };
        Returns: undefined;
      };
      _match_official: { Args: { _match: string }; Returns: boolean };
      _notify: {
        Args: {
          _account: string;
          _body: string;
          _kind: string;
          _link: string;
          _title: string;
        };
        Returns: undefined;
      };
      _notify_guardians: {
        Args: {
          _body: string;
          _kind: string;
          _link: string;
          _player: string;
          _title: string;
        };
        Returns: undefined;
      };
      _notify_org_admins: {
        Args: {
          _body: string;
          _kind: string;
          _link: string;
          _org: string;
          _title: string;
        };
        Returns: undefined;
      };
      _notify_role: {
        Args: {
          _body: string;
          _kind: string;
          _link: string;
          _role: string;
          _title: string;
        };
        Returns: undefined;
      };
      _notify_team: {
        Args: {
          _body: string;
          _kind: string;
          _link: string;
          _team: string;
          _title: string;
        };
        Returns: undefined;
      };
      _redact_competition_roster: { Args: { _snapshot: Json }; Returns: Json };
      _require_person: { Args: Record<PropertyKey, never>; Returns: string };
      _team_manager: { Args: { _team: string }; Returns: boolean };
      access_document: { Args: { _id: string }; Returns: string };
      add_competition_category: {
        Args: {
          _age_group: string;
          _competition: string;
          _cutoff: string;
          _fee: number;
          _format: string;
          _max_teams: number;
          _min_players: number;
        };
        Returns: string;
      };
      add_development_note: {
        Args: {
          _focus: string;
          _observation: string;
          _player: string;
          _team: string;
        };
        Returns: string;
      };
      add_to_roster: {
        Args: { _jersey: number; _player: string; _team: string };
        Returns: string;
      };
      archive_team: { Args: { _team: string }; Returns: undefined };
      assign_official: {
        Args: { _email: string; _match: string; _role: string };
        Returns: string;
      };
      assign_staff: {
        Args: { _person: string; _role: string; _team: string };
        Returns: undefined;
      };
      association_analytics: { Args: Record<PropertyKey, never>; Returns: Json };
      billing_overview: { Args: Record<PropertyKey, never>; Returns: Json };
      bootstrap_me: { Args: Record<PropertyKey, never>; Returns: Json };
      can_read_document_path: { Args: { _path: string }; Returns: boolean };
      close_training_session: {
        Args: { _action: string; _id: string; _notes: string };
        Returns: undefined;
      };
      competition_detail: { Args: { _id: string }; Returns: Json };
      competitions_list: { Args: Record<PropertyKey, never>; Returns: Json };
      competitions_page: { Args: { _page: number }; Returns: Json };
      correct_match_result: {
        Args: {
          _away_score: number;
          _home_score: number;
          _id: string;
          _reason: string;
        };
        Returns: undefined;
      };
      create_child_profile: {
        Args: {
          _birth_date: string;
          _dominant_foot: string;
          _full_name: string;
          _gender: string;
          _position: string;
          _regency: string;
          _relation_type: string;
        };
        Returns: string;
      };
      create_competition: {
        Args: {
          _description: string;
          _end_date: string;
          _location: string;
          _name: string;
          _org: string;
          _regency: string;
          _start_date: string;
        };
        Returns: string;
      };
      create_correction_request: {
        Args: {
          _field: string;
          _proposed: string;
          _reason: string;
          _subject_id: string;
          _subject_type: string;
        };
        Returns: string;
      };
      create_match: {
        Args: {
          _away: string;
          _category: string;
          _home: string;
          _round: string;
          _scheduled_at: string;
          _venue: string;
        };
        Returns: string;
      };
      create_organization: {
        Args: {
          _address: string;
          _description: string;
          _email: string;
          _name: string;
          _org_type: string;
          _phone: string;
          _regency: string;
        };
        Returns: string;
      };
      create_privacy_request: {
        Args: { _description: string; _subject: string; _type: string };
        Returns: string;
      };
      create_safeguarding_report: {
        Args: { _category: string; _description: string; _org: string };
        Returns: string;
      };
      create_scouting_request: {
        Args: { _days: number; _org: string; _purpose: string };
        Returns: string;
      };
      create_team: {
        Args: {
          _age_group: string;
          _name: string;
          _org: string;
          _season: number;
        };
        Returns: string;
      };
      create_training_session: {
        Args: {
          _focus: string;
          _location: string;
          _scheduled_at: string;
          _team: string;
          _title: string;
        };
        Returns: string;
      };
      create_venue: {
        Args: {
          _address: string;
          _name: string;
          _org: string;
          _regency: string;
        };
        Returns: string;
      };
      decide_scouting_access: {
        Args: { _approve: boolean; _id: string };
        Returns: undefined;
      };
      development_overview: { Args: Record<PropertyKey, never>; Returns: Json };
      end_affiliation: {
        Args: { _id: string; _reason: string };
        Returns: undefined;
      };
      end_membership: {
        Args: { _id: string; _reason: string };
        Returns: undefined;
      };
      end_staff_assignment: { Args: { _id: string }; Returns: undefined };
      gov_queue: { Args: Record<PropertyKey, never>; Returns: Json };
      grant_platform_role: {
        Args: { _email: string; _reason: string; _role: string };
        Returns: string;
      };
      handle_privacy_request: {
        Args: { _id: string; _resolution: string; _status: string };
        Returns: undefined;
      };
      has_platform_role: { Args: { _role: string }; Returns: boolean };
      invite_staff: {
        Args: { _email: string; _org: string; _role: string; _team: string };
        Returns: string;
      };
      is_org_admin: { Args: { _org: string }; Returns: boolean };
      mark_invoice_paid: {
        Args: { _id: string; _method: string; _reference: string };
        Returns: undefined;
      };
      match_detail: { Args: { _id: string }; Returns: Json };
      my_admin_org_ids: { Args: Record<PropertyKey, never>; Returns: string[] };
      my_child_ids: { Args: Record<PropertyKey, never>; Returns: string[] };
      my_children_team_ids: {
        Args: Record<PropertyKey, never>;
        Returns: string[];
      };
      my_email: { Args: Record<PropertyKey, never>; Returns: string };
      my_invitations: { Args: Record<PropertyKey, never>; Returns: Json };
      my_officiating: { Args: Record<PropertyKey, never>; Returns: Json };
      my_org_ids: { Args: Record<PropertyKey, never>; Returns: string[] };
      my_person_id: { Args: Record<PropertyKey, never>; Returns: string };
      my_schedule: { Args: Record<PropertyKey, never>; Returns: Json };
      my_team_ids: { Args: Record<PropertyKey, never>; Returns: string[] };
      my_verified_child_ids: {
        Args: Record<PropertyKey, never>;
        Returns: string[];
      };
      org_members: { Args: { _org: string }; Returns: Json };
      org_players: { Args: { _org: string }; Returns: Json };
      platform_overview: { Args: Record<PropertyKey, never>; Returns: Json };
      propose_scouting_player: {
        Args: { _player: string; _request: string };
        Returns: string;
      };
      record_match_event: {
        Args: {
          _jersey: number;
          _kind: string;
          _match: string;
          _minute: number;
          _note: string;
          _side: string;
        };
        Returns: string;
      };
      refresh_registration: { Args: { _id: string }; Returns: boolean };
      register_document: {
        Args: {
          _doc_type: string;
          _expires_on: string;
          _issued_on: string;
          _issuer: string;
          _mime: string;
          _size: number;
          _storage_path: string;
          _subject_id: string;
          _subject_type: string;
          _title: string;
        };
        Returns: string;
      };
      register_team: {
        Args: { _category: string; _team: string };
        Returns: string;
      };
      remove_competition_category: { Args: { _id: string }; Returns: undefined };
      remove_from_roster: {
        Args: { _id: string; _reason: string };
        Returns: undefined;
      };
      remove_official: { Args: { _id: string }; Returns: undefined };
      request_affiliation: {
        Args: { _org: string; _player: string };
        Returns: string;
      };
      reschedule_match: {
        Args: {
          _id: string;
          _reason: string;
          _scheduled_at: string;
          _venue: string;
        };
        Returns: undefined;
      };
      respond_invitation: {
        Args: { _accept: boolean; _id: string };
        Returns: undefined;
      };
      respond_official: {
        Args: { _accept: boolean; _id: string };
        Returns: undefined;
      };
      resubmit_guardian_evidence: {
        Args: { _relationship: string };
        Returns: undefined;
      };
      review_affiliation: {
        Args: { _approve: boolean; _id: string; _note: string };
        Returns: undefined;
      };
      review_correction: {
        Args: { _approve: boolean; _id: string; _note: string };
        Returns: undefined;
      };
      review_document: {
        Args: { _approve: boolean; _id: string; _note: string; _source: string };
        Returns: undefined;
      };
      review_guardian: {
        Args: { _approve: boolean; _id: string; _note: string; _source: string };
        Returns: undefined;
      };
      review_match_report: {
        Args: { _approve: boolean; _match: string; _note: string };
        Returns: undefined;
      };
      review_organization: {
        Args: { _action: string; _id: string; _note: string };
        Returns: undefined;
      };
      review_registration: {
        Args: { _action: string; _id: string; _note: string };
        Returns: undefined;
      };
      review_scouting_request: {
        Args: { _approve: boolean; _id: string; _note: string };
        Returns: undefined;
      };
      revoke_invitation: { Args: { _id: string }; Returns: undefined };
      revoke_platform_invite: { Args: { _id: string }; Returns: undefined };
      revoke_platform_role: {
        Args: { _id: string; _reason: string };
        Returns: undefined;
      };
      revoke_scouting_access: { Args: { _id: string }; Returns: undefined };
      scouting_overview: { Args: Record<PropertyKey, never>; Returns: Json };
      set_attendance: {
        Args: { _player: string; _session: string; _status: string };
        Returns: undefined;
      };
      set_competition_status: {
        Args: { _id: string; _status: string };
        Returns: undefined;
      };
      set_consent: {
        Args: { _grant: boolean; _player: string; _purpose: string };
        Returns: undefined;
      };
      set_match_status: {
        Args: { _action: string; _id: string; _reason: string };
        Returns: undefined;
      };
      submit_match_report: {
        Args: { _incidents: string; _match: string; _summary: string };
        Returns: undefined;
      };
      submit_organization: { Args: { _id: string }; Returns: undefined };
      team_detail: { Args: { _team: string }; Returns: Json };
      training_detail: { Args: { _id: string }; Returns: Json };
      training_overview: { Args: Record<PropertyKey, never>; Returns: Json };
      update_child_football_profile: {
        Args: { _dominant_foot: string; _player: string; _position: string };
        Returns: undefined;
      };
      update_competition: {
        Args: {
          _confirmed: boolean;
          _description: string;
          _end_date: string;
          _id: string;
          _location: string;
          _name: string;
          _points_draw: number;
          _points_win: number;
          _regency: string;
          _regulation: string;
          _start_date: string;
        };
        Returns: undefined;
      };
      update_my_profile: {
        Args: {
          _birth_date: string;
          _full_name: string;
          _phone: string;
          _regency: string;
        };
        Returns: undefined;
      };
      update_organization: {
        Args: {
          _address: string;
          _description: string;
          _email: string;
          _id: string;
          _name: string;
          _org_type: string;
          _phone: string;
          _regency: string;
        };
        Returns: undefined;
      };
      update_safeguarding_status: {
        Args: { _id: string; _status: string };
        Returns: undefined;
      };
      upsert_coach_profile: {
        Args: {
          _bio: string;
          _claimed_license: string;
          _specialization: string;
          _years: number;
        };
        Returns: undefined;
      };
      validate_match_result: { Args: { _id: string }; Returns: undefined };
      verifier_queue: { Args: Record<PropertyKey, never>; Returns: Json };
      view_scouting_player: { Args: { _access: string }; Returns: Json };
      void_invoice: {
        Args: { _id: string; _reason: string };
        Returns: undefined;
      };
      void_match_event: {
        Args: { _id: string; _reason: string };
        Returns: undefined;
      };
      withdraw_registration: {
        Args: { _id: string; _reason: string };
        Returns: undefined;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
