-- Applied via the platform migration tool.
-- Once an admin has approved a landlord, the account can no longer be re-flagged by the location check,
-- and approving also marks onboarding complete.
CREATE OR REPLACE FUNCTION public.protect_profile_trust_columns()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if public.has_role(auth.uid(), 'admin'::public.app_role) then
    return new;
  end if;

  -- A landlord may flag their own account (location outside campus range) but never clear the flag,
  -- and an account an admin has already approved is never flagged again.
  if new.flagged is distinct from old.flagged
     and not (coalesce(old.flagged, false) = false and new.flagged = true and coalesce(old.id_verified, false) = false) then
    new.flagged := old.flagged;
  end if;

  new.banned := old.banned;
  new.subscription_tier := old.subscription_tier;
  new.premium_expires_at := old.premium_expires_at;
  new.landlord_subscription_active := old.landlord_subscription_active;
  new.landlord_subscription_expires_at := old.landlord_subscription_expires_at;
  new.free_preview_used := old.free_preview_used;
  new.free_preview_hostel_id := old.free_preview_hostel_id;

  if new.id_document_url is distinct from old.id_document_url then
    new.id_verified := false;
  else
    new.id_verified := old.id_verified;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_decide_verification(_user_id uuid, _decision text, _note text DEFAULT NULL::text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT has_role(auth.uid(), 'admin'::app_role) THEN RAISE EXCEPTION 'Admins only'; END IF;
  IF _decision NOT IN ('verify','unverified','flag') THEN RAISE EXCEPTION 'Invalid decision'; END IF;
  IF _decision = 'verify' THEN
    UPDATE public.profiles SET id_verified = true, flagged = false, onboarding_complete = true WHERE id = _user_id;
    UPDATE public.landlord_verifications SET status = 'approved', admin_notes = NULL, updated_at = now() WHERE user_id = _user_id;
  ELSIF _decision = 'unverified' THEN
    UPDATE public.profiles SET id_verified = false WHERE id = _user_id;
    UPDATE public.landlord_verifications SET status = 'rejected', admin_notes = left(_note, 500), updated_at = now() WHERE user_id = _user_id;
  ELSE
    UPDATE public.profiles SET id_verified = false, flagged = true WHERE id = _user_id;
    UPDATE public.landlord_verifications SET status = 'rejected', admin_notes = NULL, updated_at = now() WHERE user_id = _user_id;
  END IF;
END; $function$;
