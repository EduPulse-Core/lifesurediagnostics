-- LifeSure Diagnostics: public report authenticity verification
-- Returns only non-sensitive metadata for a published report.
CREATE OR REPLACE FUNCTION public.verify_report_public(
  p_report_code text,
  p_verification_token text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
STABLE
AS $function$
DECLARE
  v_report public.reports%ROWTYPE;
BEGIN
  IF nullif(btrim(p_report_code), '') IS NULL
     OR nullif(btrim(p_verification_token), '') IS NULL THEN
    RETURN jsonb_build_object('verified', false, 'reason', 'invalid_request');
  END IF;

  SELECT r.*
    INTO v_report
    FROM public.reports AS r
   WHERE r.report_code = btrim(p_report_code)
     AND r.verification_token = btrim(p_verification_token)
     AND r.status = 'published'::public.report_status;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'verified', false,
      'reason', 'report_not_found_or_not_published'
    );
  END IF;

  RETURN jsonb_build_object(
    'verified', true,
    'report_code', v_report.report_code,
    'status', 'published',
    'report_date', v_report.published_at,
    'version', v_report.version,
    'message', 'This report matches a published LifeSure Diagnostics record. Clinical testing and authorization remain with the performing laboratory.'
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.verify_report_public(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.verify_report_public(text, text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_report_public(text, text) TO anon, authenticated;
