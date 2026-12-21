CREATE TABLE public.products (id text PRIMARY KEY, name text NOT NULL, description text NOT NULL, price_cents integer NOT NULL CHECK(price_cents >= 0), image text NOT NULL, category text NOT NULL, tag text, active boolean NOT NULL DEFAULT true, sort_order integer NOT NULL DEFAULT 0);
GRANT SELECT ON public.products TO anon, authenticated; GRANT ALL ON public.products TO service_role;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY products_public ON public.products FOR SELECT TO anon, authenticated USING(active);
CREATE TABLE public.carts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), session_hash text NOT NULL, status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','finalized')), revision integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.carts TO service_role; ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX carts_active_session ON public.carts(session_hash) WHERE status='active';
CREATE INDEX carts_session_created ON public.carts(session_hash, created_at DESC);
CREATE TABLE public.cart_items (cart_id uuid NOT NULL REFERENCES public.carts(id), product_id text NOT NULL REFERENCES public.products(id), quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 99), PRIMARY KEY(cart_id,product_id));
GRANT ALL ON public.cart_items TO service_role; ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
CREATE INDEX cart_items_product ON public.cart_items(product_id);
CREATE TABLE public.orders (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), cart_id uuid NOT NULL UNIQUE REFERENCES public.carts(id), session_hash text NOT NULL, status text NOT NULL DEFAULT 'finalized' CHECK(status='finalized'), total_cents integer NOT NULL CHECK(total_cents >= 0), created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.orders TO service_role; ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE INDEX orders_session_created ON public.orders(session_hash,created_at DESC);
CREATE TABLE public.order_items (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES public.orders(id), product_id text NOT NULL REFERENCES public.products(id), product_name text NOT NULL, unit_price_cents integer NOT NULL CHECK(unit_price_cents >= 0), quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 99), line_total_cents integer GENERATED ALWAYS AS (unit_price_cents * quantity) STORED);
GRANT ALL ON public.order_items TO service_role; ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
CREATE INDEX order_items_order ON public.order_items(order_id); CREATE INDEX order_items_product ON public.order_items(product_id);
INSERT INTO public.products(id,name,description,price_cents,image,category,tag,sort_order) VALUES
('smash-da-casa','Smash da Casa','Dois smash burgers, cheddar, cebola caramelizada e molho Macneck no brioche.',3490,'/images/brasa-burger.jpg','Lanches','O favorito',1),
('croque-mac','Croque Mac','Pão de fermentação natural, presunto, gruyère e um bechamel bem cremoso.',2900,'/images/croque-monsieur.jpg','Lanches',NULL,2),
('pappardelle-ragu','Pappardelle ao Ragu','Massa fresca, ragu de carne cozido lentamente, parmesão e manjericão.',5200,'/images/pappardelle-ragu.jpg','Pratos','Da cozinha',3),
('frango-pure','Frango & Purê','Frango crocante com ervas, purê sedoso de batatas e manteiga tostada.',4600,'/images/frango-pure.jpg','Pratos',NULL,4),
('batatas-da-casa','Batatas da Casa','Batatas rústicas com alecrim, flor de sal e maionese de alho assado.',2200,'/images/batatas-rusticas.jpg','Para dividir','Vai bem com tudo',5),
('burrata-tomates','Burrata & Tomates','Burrata cremosa, tomates confitados, manjericão e crostini de sourdough.',3800,'/images/burrata-tomates.jpg','Para dividir',NULL,6),
('pudim-caramelo','Pudim de Caramelo','Clássico pudim de leite, liso e delicado, com calda dourada de caramelo.',1800,'/images/pudim-caramelo.jpg','Doces & bebidas','Final feliz',7),
('limonada-macneck','Limonada Macneck','Limão siciliano, gelo e um toque de alecrim. Leve, cítrica e refrescante.',1200,'/images/limonada-casa.jpg','Doces & bebidas',NULL,8);
CREATE FUNCTION public.change_cart(p_session_hash text, p_action text, p_product_id text, p_quantity integer, p_revision integer) RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$
DECLARE c public.carts; q integer;
BEGIN
 IF length(p_session_hash) <> 64 THEN RAISE EXCEPTION 'INVALID_SESSION'; END IF;
 INSERT INTO public.carts(session_hash) VALUES(p_session_hash) ON CONFLICT (session_hash) WHERE status='active' DO NOTHING;
 SELECT * INTO c FROM public.carts WHERE session_hash=p_session_hash AND status='active' FOR UPDATE;
 IF c.revision <> p_revision THEN RAISE EXCEPTION 'STALE_CART'; END IF;
 IF p_action='clear' THEN DELETE FROM public.cart_items WHERE cart_id=c.id;
 ELSIF p_action IN ('add','set') THEN
  IF NOT EXISTS(SELECT 1 FROM public.products WHERE id=p_product_id AND active) AND p_quantity <> 0 THEN RAISE EXCEPTION 'UNAVAILABLE_PRODUCT'; END IF;
  IF p_action='add' THEN SELECT COALESCE((SELECT quantity FROM public.cart_items WHERE cart_id=c.id AND product_id=p_product_id),0)+1 INTO q; ELSE q:=p_quantity; END IF;
  IF q IS NULL OR q < 0 OR q > 99 THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
  IF q=0 THEN DELETE FROM public.cart_items WHERE cart_id=c.id AND product_id=p_product_id;
  ELSE INSERT INTO public.cart_items(cart_id,product_id,quantity) VALUES(c.id,p_product_id,q) ON CONFLICT(cart_id,product_id) DO UPDATE SET quantity=excluded.quantity; END IF;
 ELSE RAISE EXCEPTION 'INVALID_ACTION'; END IF;
 UPDATE public.carts SET revision=revision+1,updated_at=now() WHERE id=c.id;
 RETURN c.id;
END; $$;
REVOKE ALL ON FUNCTION public.change_cart(text,text,text,integer,integer) FROM PUBLIC, anon, authenticated; GRANT EXECUTE ON FUNCTION public.change_cart(text,text,text,integer,integer) TO service_role;
CREATE FUNCTION public.finalize_order(p_session_hash text,p_cart_id uuid,p_revision integer,p_total_cents integer) RETURNS uuid LANGUAGE plpgsql SET search_path=public AS $$
DECLARE c public.carts; oid uuid; total integer;
BEGIN
 SELECT * INTO c FROM public.carts WHERE id=p_cart_id AND session_hash=p_session_hash FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_CART'; END IF;
 SELECT id INTO oid FROM public.orders WHERE cart_id=c.id;
 IF oid IS NOT NULL THEN RETURN oid; END IF;
 IF c.status <> 'active' OR c.revision <> p_revision THEN RAISE EXCEPTION 'STALE_CART'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.cart_items WHERE cart_id=c.id) THEN RAISE EXCEPTION 'EMPTY_CART'; END IF;
 PERFORM p.id FROM public.products p JOIN public.cart_items i ON i.product_id=p.id WHERE i.cart_id=c.id FOR SHARE OF p;
 IF EXISTS(SELECT 1 FROM public.cart_items i JOIN public.products p ON p.id=i.product_id WHERE i.cart_id=c.id AND NOT p.active) THEN RAISE EXCEPTION 'UNAVAILABLE_PRODUCT'; END IF;
 SELECT SUM(p.price_cents*i.quantity) INTO total FROM public.cart_items i JOIN public.products p ON p.id=i.product_id WHERE i.cart_id=c.id;
 IF total <> p_total_cents THEN RAISE EXCEPTION 'PRICE_CHANGED'; END IF;
 INSERT INTO public.orders(cart_id,session_hash,total_cents) VALUES(c.id,p_session_hash,total) RETURNING id INTO oid;
 INSERT INTO public.order_items(order_id,product_id,product_name,unit_price_cents,quantity) SELECT oid,p.id,p.name,p.price_cents,i.quantity FROM public.cart_items i JOIN public.products p ON p.id=i.product_id WHERE i.cart_id=c.id;
 UPDATE public.carts SET status='finalized',updated_at=now() WHERE id=c.id;
 RETURN oid;
END; $$;
REVOKE ALL ON FUNCTION public.finalize_order(text,uuid,integer,integer) FROM PUBLIC, anon, authenticated; GRANT EXECUTE ON FUNCTION public.finalize_order(text,uuid,integer,integer) TO service_role;