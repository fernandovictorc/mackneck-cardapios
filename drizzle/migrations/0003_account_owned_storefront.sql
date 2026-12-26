ALTER TABLE public.carts ADD COLUMN user_id uuid;
ALTER TABLE public.orders ADD COLUMN user_id uuid;
CREATE UNIQUE INDEX carts_one_active_user ON public.carts(user_id) WHERE status='active' AND user_id IS NOT NULL;
CREATE INDEX orders_user_history ON public.orders(user_id,created_at DESC,id);
CREATE INDEX carts_user ON public.carts(user_id);
GRANT SELECT ON public.carts,public.cart_items,public.orders,public.order_items TO authenticated;
CREATE POLICY carts_owner_read ON public.carts FOR SELECT TO authenticated USING (user_id=(SELECT auth.uid()));
CREATE POLICY cart_items_owner_read ON public.cart_items FOR SELECT TO authenticated USING (cart_id IN (SELECT id FROM public.carts WHERE user_id=(SELECT auth.uid())));
CREATE POLICY orders_owner_read ON public.orders FOR SELECT TO authenticated USING (user_id=(SELECT auth.uid()));
CREATE POLICY order_items_owner_read ON public.order_items FOR SELECT TO authenticated USING (order_id IN (SELECT id FROM public.orders WHERE user_id=(SELECT auth.uid())));
CREATE FUNCTION public.ensure_account_cart(p_user_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cid uuid; h text;
BEGIN
 IF p_user_id IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 h:=repeat(replace(p_user_id::text,'-',''),2);
 INSERT INTO public.carts(session_hash,user_id) VALUES(h,p_user_id) ON CONFLICT(session_hash) WHERE status='active' DO NOTHING;
 SELECT id INTO cid FROM public.carts WHERE user_id=p_user_id AND status='active' FOR UPDATE;
 IF cid IS NULL THEN RAISE EXCEPTION 'INVALID_CART'; END IF;
 RETURN cid;
END; $$;
REVOKE ALL ON FUNCTION public.ensure_account_cart(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_account_cart(uuid) TO service_role;
CREATE FUNCTION public.account_storefront(p_action text,p_revision integer DEFAULT 0,p_product_id text DEFAULT '',p_quantity integer DEFAULT 0,p_cart_id uuid DEFAULT NULL,p_total_cents integer DEFAULT 0,p_order_id uuid DEFAULT NULL,p_items jsonb DEFAULT '[]'::jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid; cid uuid; oid uuid; h text;
BEGIN
 uid:=auth.uid(); IF uid IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 IF p_action IN ('editOrder','removeOrder') THEN
 SELECT session_hash INTO h FROM public.orders WHERE id=p_order_id AND user_id=uid;
 IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_ORDER'; END IF;
 RETURN public.manage_saved_order(h,p_order_id,p_revision,CASE WHEN p_action='editOrder' THEN 'edit' ELSE 'remove' END,p_items);
 ELSIF p_action='checkout' THEN
 SELECT session_hash INTO h FROM public.carts WHERE id=p_cart_id AND user_id=uid;
 IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_CART'; END IF;
 oid:=public.finalize_order(h,p_cart_id,p_revision,p_total_cents);
 UPDATE public.orders SET user_id=uid WHERE id=oid AND (user_id IS NULL OR user_id=uid);
 RETURN oid;
 ELSIF p_action IN ('init','add','set','clear') THEN
 cid:=public.ensure_account_cart(uid);
 IF p_action='init' THEN RETURN cid; END IF;
 SELECT session_hash INTO h FROM public.carts WHERE id=cid;
 RETURN public.change_cart(h,p_action,p_product_id,p_quantity,p_revision);
 END IF;
 RAISE EXCEPTION 'INVALID_ACTION';
END; $$;
REVOKE ALL ON FUNCTION public.account_storefront(text,integer,text,integer,uuid,integer,uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.account_storefront(text,integer,text,integer,uuid,integer,uuid,jsonb) TO authenticated;
CREATE FUNCTION public.merge_account_cart(p_batch_id uuid,p_items jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid; cid uuid; receipt public.carts; h text;
BEGIN
 uid:=auth.uid(); IF uid IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 IF p_batch_id IS NULL OR jsonb_typeof(p_items)<>'array' OR jsonb_array_length(p_items)>200 THEN RAISE EXCEPTION 'INVALID_BATCH'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_to_recordset(p_items) AS i(product_id text,quantity integer) WHERE product_id IS NULL OR quantity IS NULL OR quantity<1 OR quantity>99) THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
 IF (SELECT count(*) FROM jsonb_to_recordset(p_items) AS i(product_id text,quantity integer))<>(SELECT count(DISTINCT product_id) FROM jsonb_to_recordset(p_items) AS i(product_id text,quantity integer)) THEN RAISE EXCEPTION 'INVALID_BATCH'; END IF;
 cid:=public.ensure_account_cart(uid);
 SELECT * INTO receipt FROM public.carts WHERE id=p_batch_id;
 IF FOUND THEN
 IF receipt.user_id<>uid OR receipt.user_id IS NULL OR receipt.status<>'finalized' OR EXISTS(SELECT 1 FROM public.orders WHERE cart_id=receipt.id) THEN RAISE EXCEPTION 'INVALID_BATCH'; END IF;
 IF EXISTS((SELECT product_id,quantity FROM public.cart_items WHERE cart_id=receipt.id EXCEPT SELECT product_id,quantity FROM jsonb_to_recordset(p_items) AS i(product_id text,quantity integer)) UNION ALL (SELECT product_id,quantity FROM jsonb_to_recordset(p_items) AS i(product_id text,quantity integer) EXCEPT SELECT product_id,quantity FROM public.cart_items WHERE cart_id=receipt.id)) THEN RAISE EXCEPTION 'BATCH_CHANGED'; END IF;
 RETURN cid;
 END IF;
 IF EXISTS(SELECT 1 FROM jsonb_to_recordset(p_items) AS i(product_id text,quantity integer) WHERE NOT EXISTS(SELECT 1 FROM public.products p WHERE p.id=i.product_id AND p.active)) THEN RAISE EXCEPTION 'UNAVAILABLE_PRODUCT'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_to_recordset(p_items) AS i(product_id text,quantity integer) LEFT JOIN public.cart_items ci ON ci.cart_id=cid AND ci.product_id=i.product_id WHERE i.quantity+coalesce(ci.quantity,0)>99) THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
 SELECT session_hash INTO h FROM public.carts WHERE id=cid;
 INSERT INTO public.carts(id,session_hash,user_id,status) VALUES(p_batch_id,h,uid,'finalized');
 INSERT INTO public.cart_items(cart_id,product_id,quantity) SELECT p_batch_id,product_id,quantity FROM jsonb_to_recordset(p_items) AS i(product_id text,quantity integer);
 INSERT INTO public.cart_items(cart_id,product_id,quantity) SELECT cid,product_id,quantity FROM jsonb_to_recordset(p_items) AS i(product_id text,quantity integer) ON CONFLICT(cart_id,product_id) DO UPDATE SET quantity=public.cart_items.quantity+excluded.quantity;
 UPDATE public.carts SET revision=revision+1,updated_at=now() WHERE id=cid AND jsonb_array_length(p_items)>0;
 RETURN cid;
END; $$;
REVOKE ALL ON FUNCTION public.merge_account_cart(uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.merge_account_cart(uuid,jsonb) TO authenticated;
CREATE FUNCTION public.claim_guest_storefront(p_user_id uuid,p_session_hash text) RETURNS void LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF p_user_id IS NULL OR p_session_hash IS NULL OR length(p_session_hash)<>64 THEN RAISE EXCEPTION 'INVALID_SESSION'; END IF;
 PERFORM id FROM public.carts WHERE session_hash=p_session_hash AND user_id IS NULL FOR UPDATE;
 UPDATE public.orders SET user_id=p_user_id WHERE session_hash=p_session_hash AND user_id IS NULL;
 UPDATE public.carts SET user_id=p_user_id,status='finalized',updated_at=now() WHERE session_hash=p_session_hash AND user_id IS NULL;
END; $$;
REVOKE ALL ON FUNCTION public.claim_guest_storefront(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_guest_storefront(uuid,text) TO service_role;