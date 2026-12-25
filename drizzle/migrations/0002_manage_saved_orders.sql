ALTER TABLE public.orders ADD COLUMN revision integer NOT NULL DEFAULT 0, ADD COLUMN removed_at timestamptz;
CREATE OR REPLACE FUNCTION public.manage_saved_order(p_session_hash text, p_order_id uuid, p_revision integer, p_action text, p_items jsonb DEFAULT '[]'::jsonb) RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$
DECLARE o public.orders; total integer;
BEGIN
 SELECT * INTO o FROM public.orders WHERE id=p_order_id AND session_hash=p_session_hash FOR UPDATE;
 IF NOT FOUND OR o.removed_at IS NOT NULL THEN RAISE EXCEPTION 'INVALID_ORDER'; END IF;
 IF o.revision <> p_revision THEN RAISE EXCEPTION 'STALE_ORDER'; END IF;
 IF p_action='remove' THEN
 UPDATE public.orders SET removed_at=now(), revision=revision+1 WHERE id=o.id;
 ELSIF p_action='edit' THEN
 IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items)=0 THEN RAISE EXCEPTION 'EMPTY_ORDER'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_to_recordset(p_items) AS i(id uuid, quantity integer) WHERE quantity IS NULL OR quantity<0 OR quantity>99) THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
 IF (SELECT count(*) FROM jsonb_to_recordset(p_items) AS i(id uuid, quantity integer)) <> (SELECT count(DISTINCT id) FROM jsonb_to_recordset(p_items) AS i(id uuid, quantity integer)) OR EXISTS(SELECT 1 FROM jsonb_to_recordset(p_items) AS i(id uuid, quantity integer) WHERE id IS NULL OR NOT EXISTS(SELECT 1 FROM public.order_items oi WHERE oi.id=i.id AND oi.order_id=o.id)) OR jsonb_array_length(p_items) <> (SELECT count(*) FROM public.order_items WHERE order_id=o.id) THEN RAISE EXCEPTION 'INVALID_ORDER_ITEMS'; END IF;
 IF NOT EXISTS(SELECT 1 FROM jsonb_to_recordset(p_items) AS i(id uuid, quantity integer) WHERE quantity>0) THEN RAISE EXCEPTION 'EMPTY_ORDER'; END IF;
 UPDATE public.order_items oi SET quantity=i.quantity FROM jsonb_to_recordset(p_items) AS i(id uuid, quantity integer) WHERE oi.order_id=o.id AND oi.id=i.id AND i.quantity>0;
 DELETE FROM public.order_items oi USING jsonb_to_recordset(p_items) AS i(id uuid, quantity integer) WHERE oi.order_id=o.id AND oi.id=i.id AND i.quantity=0;
 SELECT sum(line_total_cents) INTO total FROM public.order_items WHERE order_id=o.id;
 UPDATE public.orders SET total_cents=total, revision=revision+1 WHERE id=o.id;
 ELSE RAISE EXCEPTION 'INVALID_ACTION'; END IF;
 RETURN o.id;
END; $$;
REVOKE ALL ON FUNCTION public.manage_saved_order(text,uuid,integer,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.manage_saved_order(text,uuid,integer,text,jsonb) TO service_role;