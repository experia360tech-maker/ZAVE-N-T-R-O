-- Add server-enforced product approval and review moderation.

CREATE OR REPLACE FUNCTION public.current_vendor_id()
RETURNS UUID AS $$
  SELECT v.id
  FROM public.vendors v
  JOIN public.profiles p ON p.id = v.user_id
  WHERE v.user_id = auth.uid() AND p.is_active = TRUE
  LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.is_approved_vendor()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.vendors v
    JOIN public.profiles p ON p.id = v.user_id
    WHERE v.user_id = auth.uid()
      AND v.status = 'approved'
      AND p.is_active = TRUE
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.is_active_account()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND is_active = TRUE
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Keep disabled accounts from continuing to read or write private marketplace data
-- with an access token that was issued before the admin disabled the account.
DROP POLICY IF EXISTS "Users view own profile or admin views all" ON public.profiles;
CREATE POLICY "Users view own profile or admin views all"
  ON public.profiles FOR SELECT
  USING ((id = auth.uid() AND public.is_active_account()) OR public.is_admin());

DROP POLICY IF EXISTS "Users update own profile (non-role) or admin updates all" ON public.profiles;
CREATE POLICY "Users update own profile (non-role) or admin updates all"
  ON public.profiles FOR UPDATE
  USING ((id = auth.uid() AND public.is_active_account()) OR public.is_admin())
  WITH CHECK (
    public.is_admin() OR (
      id = auth.uid() AND public.is_active_account()
      AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "Addresses owned by user or admin" ON public.addresses;
CREATE POLICY "Addresses owned by active user or admin"
  ON public.addresses FOR ALL
  USING ((user_id = auth.uid() AND public.is_active_account()) OR public.is_admin())
  WITH CHECK ((user_id = auth.uid() AND public.is_active_account()) OR public.is_admin());

DROP POLICY IF EXISTS "Saved payment methods owned by user" ON public.payment_methods_saved;
CREATE POLICY "Saved payment methods owned by active user"
  ON public.payment_methods_saved FOR ALL
  USING ((user_id = auth.uid() AND public.is_active_account()) OR public.is_admin())
  WITH CHECK ((user_id = auth.uid() AND public.is_active_account()) OR public.is_admin());

DROP POLICY IF EXISTS "User manages own cart" ON public.carts;
CREATE POLICY "Active user manages own cart"
  ON public.carts FOR ALL
  USING (user_id = auth.uid() AND public.is_active_account())
  WITH CHECK (user_id = auth.uid() AND public.is_active_account());

DROP POLICY IF EXISTS "User manages own cart items" ON public.cart_items;
CREATE POLICY "Active user manages own cart items"
  ON public.cart_items FOR ALL
  USING (public.is_active_account() AND EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_items.cart_id AND c.user_id = auth.uid()))
  WITH CHECK (public.is_active_account() AND EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_items.cart_id AND c.user_id = auth.uid()));

DROP POLICY IF EXISTS "User manages own wishlist" ON public.wishlists;
CREATE POLICY "Active user manages own wishlist"
  ON public.wishlists FOR ALL
  USING (user_id = auth.uid() AND public.is_active_account())
  WITH CHECK (user_id = auth.uid() AND public.is_active_account());

DROP POLICY IF EXISTS "Customer views own orders or admin views all" ON public.orders;
CREATE POLICY "Active customer views own orders or admin views all"
  ON public.orders FOR SELECT
  USING ((customer_id = auth.uid() AND public.is_active_account()) OR public.is_admin());

DROP POLICY IF EXISTS "Customer/Vendor/Admin view scoped suborders" ON public.suborders;
CREATE POLICY "Active customer/vendor/admin view scoped suborders"
  ON public.suborders FOR SELECT
  USING (
    public.is_admin()
    OR (vendor_id = public.current_vendor_id() AND public.is_approved_vendor())
    OR (public.is_active_account() AND EXISTS (
      SELECT 1 FROM public.orders o WHERE o.id = suborders.parent_order_id AND o.customer_id = auth.uid()
    ))
  );

DROP POLICY IF EXISTS "Customer/Vendor/Admin view scoped order items" ON public.order_items;
CREATE POLICY "Active customer/vendor/admin view scoped order items"
  ON public.order_items FOR SELECT
  USING (
    public.is_admin()
    OR (vendor_id = public.current_vendor_id() AND public.is_approved_vendor())
    OR (public.is_active_account() AND EXISTS (
      SELECT 1 FROM public.orders o WHERE o.id = order_items.order_id AND o.customer_id = auth.uid()
    ))
  );

DROP POLICY IF EXISTS "Customer views own payments or admin" ON public.payments;
CREATE POLICY "Active customer views own payments or admin"
  ON public.payments FOR SELECT
  USING ((customer_id = auth.uid() AND public.is_active_account()) OR public.is_admin());

DROP POLICY IF EXISTS "Customer/Admin view refunds" ON public.refunds;
CREATE POLICY "Active customer/admin view refunds"
  ON public.refunds FOR SELECT
  USING (
    public.is_admin()
    OR (customer_id = auth.uid() AND public.is_active_account())
    OR EXISTS (SELECT 1 FROM public.suborders s WHERE s.id = refunds.suborder_id AND s.vendor_id = public.current_vendor_id() AND public.is_approved_vendor())
  );

DROP POLICY IF EXISTS "Vendor or admin manages shipping records" ON public.shipping_records;
CREATE POLICY "Approved vendor or admin manages shipping records"
  ON public.shipping_records FOR ALL
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.suborders s
      WHERE s.id = shipping_records.suborder_id
        AND s.vendor_id = public.current_vendor_id()
        AND public.is_approved_vendor()
    )
  )
  WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.suborders s
      WHERE s.id = shipping_records.suborder_id
        AND s.vendor_id = public.current_vendor_id()
        AND public.is_approved_vendor()
    )
  );

DROP POLICY IF EXISTS "Customer/Vendor/Admin view cancellations" ON public.cancellations;
CREATE POLICY "Active customer/vendor/admin view cancellations"
  ON public.cancellations FOR SELECT
  USING (
    public.is_admin()
    OR (customer_id = auth.uid() AND public.is_active_account())
    OR EXISTS (SELECT 1 FROM public.suborders s WHERE s.id = cancellations.suborder_id AND s.vendor_id = public.current_vendor_id() AND public.is_approved_vendor())
  );

DROP POLICY IF EXISTS "Customer requests cancellation" ON public.cancellations;
CREATE POLICY "Active customer requests cancellation"
  ON public.cancellations FOR INSERT
  WITH CHECK (customer_id = auth.uid() AND public.is_active_account());

DROP POLICY IF EXISTS "Shipping records scoped read" ON public.shipping_records;
CREATE POLICY "Active customer/vendor/admin reads shipping records"
  ON public.shipping_records FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.suborders s
      LEFT JOIN public.orders o ON o.id = s.parent_order_id
      WHERE s.id = shipping_records.suborder_id
        AND ((s.vendor_id = public.current_vendor_id() AND public.is_approved_vendor())
          OR (public.is_active_account() AND o.customer_id = auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Customer/Vendor/Admin view returns" ON public.returns;
CREATE POLICY "Active customer/vendor/admin view returns"
  ON public.returns FOR SELECT
  USING (
    public.is_admin()
    OR (customer_id = auth.uid() AND public.is_active_account())
    OR (vendor_id = public.current_vendor_id() AND public.is_approved_vendor())
  );

DROP POLICY IF EXISTS "Customer creates return request" ON public.returns;
CREATE POLICY "Active customer creates return request"
  ON public.returns FOR INSERT
  WITH CHECK (customer_id = auth.uid() AND public.is_active_account());

DROP POLICY IF EXISTS "Vendor or admin updates return" ON public.returns;
CREATE POLICY "Approved vendor or admin updates return"
  ON public.returns FOR UPDATE
  USING (public.is_admin() OR (vendor_id = public.current_vendor_id() AND public.is_approved_vendor()))
  WITH CHECK (public.is_admin() OR (vendor_id = public.current_vendor_id() AND public.is_approved_vendor()));

DROP POLICY IF EXISTS "Users read own notifications or role notifications" ON public.notifications;
CREATE POLICY "Active users read own notifications or role notifications"
  ON public.notifications FOR SELECT
  USING (
    public.is_admin()
    OR (user_id = auth.uid() AND public.is_active_account())
  );

DROP POLICY IF EXISTS "Customers view own pending reviews" ON public.reviews;
CREATE POLICY "Active customers view own reviews"
  ON public.reviews FOR SELECT
  USING (customer_id = auth.uid() AND public.is_active_account());

DROP POLICY IF EXISTS "Customers submit reviews for moderation" ON public.reviews;
CREATE POLICY "Active customers submit reviews for moderation"
  ON public.reviews FOR INSERT
  WITH CHECK (customer_id = auth.uid() AND public.is_active_account() AND moderation_status = 'pending');

DROP POLICY IF EXISTS "Customers edit their pending reviews" ON public.reviews;
CREATE POLICY "Active customers edit pending reviews"
  ON public.reviews FOR UPDATE
  USING (customer_id = auth.uid() AND public.is_active_account() AND moderation_status = 'pending')
  WITH CHECK (customer_id = auth.uid() AND public.is_active_account() AND moderation_status = 'pending');

DROP POLICY IF EXISTS "Customer deletes own review or admin" ON public.reviews;
CREATE POLICY "Active customer deletes own review or admin"
  ON public.reviews FOR DELETE
  USING ((customer_id = auth.uid() AND public.is_active_account()) OR public.is_admin());

DROP POLICY IF EXISTS "Users mark own notifications read" ON public.notifications;
CREATE POLICY "Active users mark own notifications read"
  ON public.notifications FOR UPDATE
  USING ((user_id = auth.uid() AND public.is_active_account()) OR public.is_admin())
  WITH CHECK ((user_id = auth.uid() AND public.is_active_account()) OR public.is_admin());

DROP POLICY IF EXISTS "Users manage own support tickets or admin" ON public.support_tickets;
CREATE POLICY "Active users manage own support tickets or admin"
  ON public.support_tickets FOR ALL
  USING ((user_id = auth.uid() AND public.is_active_account()) OR public.is_admin())
  WITH CHECK ((user_id = auth.uid() AND public.is_active_account()) OR public.is_admin());

ALTER TABLE public.products ALTER COLUMN approval_status SET DEFAULT 'pending';

DROP POLICY IF EXISTS "Only approved vendors insert own products" ON public.products;
DROP POLICY IF EXISTS "Vendors submit products pending admin approval" ON public.products;
CREATE POLICY "Vendors submit products pending admin approval"
  ON public.products FOR INSERT
  WITH CHECK (
    public.is_admin()
    OR (
      vendor_id = public.current_vendor_id()
      AND public.is_approved_vendor()
      AND approval_status = 'pending'
    )
  );

CREATE OR REPLACE FUNCTION public.guard_product_moderation_fields()
RETURNS TRIGGER AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.name IS DISTINCT FROM OLD.name
      OR NEW.description IS DISTINCT FROM OLD.description
      OR NEW.specifications IS DISTINCT FROM OLD.specifications
      OR NEW.price IS DISTINCT FROM OLD.price
      OR NEW.sale_price IS DISTINCT FROM OLD.sale_price
      OR NEW.sku IS DISTINCT FROM OLD.sku
      OR NEW.category_id IS DISTINCT FROM OLD.category_id
      OR NEW.subcategory_id IS DISTINCT FROM OLD.subcategory_id
      OR NEW.brand_id IS DISTINCT FROM OLD.brand_id THEN
      NEW.approval_status := 'pending';
      NEW.rejection_reason := NULL;
    ELSE
      NEW.approval_status := OLD.approval_status;
      NEW.rejection_reason := OLD.rejection_reason;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_guard_product_moderation_fields ON public.products;
CREATE TRIGGER trg_guard_product_moderation_fields
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.guard_product_moderation_fields();

ALTER TABLE public.reviews
  ADD COLUMN IF NOT EXISTS moderation_status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS moderation_reason TEXT,
  ADD COLUMN IF NOT EXISTS vendor_reply TEXT,
  ADD COLUMN IF NOT EXISTS vendor_replied_at TIMESTAMPTZ;

ALTER TABLE public.reviews DROP CONSTRAINT IF EXISTS reviews_moderation_status_check;
ALTER TABLE public.reviews
  ADD CONSTRAINT reviews_moderation_status_check
  CHECK (moderation_status IN ('pending', 'published', 'hidden'));

-- Keep existing customer reviews visible during the rollout.
UPDATE public.reviews SET moderation_status = 'published' WHERE moderation_status = 'pending';

DROP POLICY IF EXISTS "Public reads reviews" ON public.reviews;
CREATE POLICY "Public reads published reviews"
  ON public.reviews FOR SELECT
  USING (moderation_status = 'published' OR public.is_admin());

DROP POLICY IF EXISTS "Authenticated customer writes own review" ON public.reviews;
CREATE POLICY "Customers submit reviews for moderation"
  ON public.reviews FOR INSERT
  WITH CHECK (customer_id = auth.uid() AND public.is_active_account() AND moderation_status = 'pending');

DROP POLICY IF EXISTS "Admin moderates reviews" ON public.reviews;
CREATE POLICY "Admin moderates reviews"
  ON public.reviews FOR UPDATE
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Customers view own pending reviews"
  ON public.reviews FOR SELECT
  USING (customer_id = auth.uid() AND public.is_active_account());

CREATE POLICY "Customers edit their pending reviews"
  ON public.reviews FOR UPDATE
  USING (customer_id = auth.uid() AND public.is_active_account() AND moderation_status = 'pending')
  WITH CHECK (customer_id = auth.uid() AND public.is_active_account() AND moderation_status = 'pending');

DROP POLICY IF EXISTS "Approved vendor replies to own product reviews" ON public.reviews;
CREATE POLICY "Approved vendor replies to own product reviews"
  ON public.reviews FOR UPDATE
  USING (
    moderation_status = 'published'
    AND public.is_approved_vendor()
    AND EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = reviews.product_id AND p.vendor_id = public.current_vendor_id()
    )
  )
  WITH CHECK (
    moderation_status = 'published'
    AND public.is_approved_vendor()
    AND EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = reviews.product_id AND p.vendor_id = public.current_vendor_id()
    )
  );

CREATE OR REPLACE FUNCTION public.guard_review_moderation_fields()
RETURNS TRIGGER AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF OLD.customer_id = auth.uid() AND OLD.moderation_status = 'pending' THEN
    IF NEW.moderation_status <> 'pending'
      OR (to_jsonb(NEW) - 'rating' - 'title' - 'comment')
        IS DISTINCT FROM (to_jsonb(OLD) - 'rating' - 'title' - 'comment') THEN
      RAISE EXCEPTION 'Customers may only edit their own pending review text and rating';
    END IF;
    RETURN NEW;
  END IF;

  IF public.is_approved_vendor() AND EXISTS (
    SELECT 1 FROM public.products p
    WHERE p.id = OLD.product_id AND p.vendor_id = public.current_vendor_id()
  ) THEN
    IF (to_jsonb(NEW) - 'vendor_reply' - 'vendor_replied_at')
      IS DISTINCT FROM (to_jsonb(OLD) - 'vendor_reply' - 'vendor_replied_at') THEN
      RAISE EXCEPTION 'Vendors may only edit their reply to a review';
    END IF;
    NEW.vendor_replied_at := CASE
      WHEN NULLIF(BTRIM(NEW.vendor_reply), '') IS NULL THEN NULL
      ELSE NOW()
    END;
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Only administrators or the owning approved vendor can update this review';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_guard_review_moderation_fields ON public.reviews;
CREATE TRIGGER trg_guard_review_moderation_fields
  BEFORE UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.guard_review_moderation_fields();

CREATE OR REPLACE FUNCTION public.update_product_rating()
RETURNS TRIGGER AS $$
DECLARE
  target_product_id UUID;
BEGIN
  target_product_id := COALESCE(NEW.product_id, OLD.product_id);
  UPDATE public.products
  SET rating_avg = COALESCE((
        SELECT ROUND(AVG(rating)::numeric, 2)
        FROM public.reviews
        WHERE product_id = target_product_id AND moderation_status = 'published'
      ), 0),
      review_count = (
        SELECT COUNT(*)
        FROM public.reviews
        WHERE product_id = target_product_id AND moderation_status = 'published'
      )
  WHERE id = target_product_id;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_reviews_rating ON public.reviews;
CREATE TRIGGER trg_reviews_rating
  AFTER INSERT OR UPDATE OR DELETE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.update_product_rating();

CREATE OR REPLACE FUNCTION public.validate_customer_return_request()
RETURNS TRIGGER AS $$
DECLARE
  order_row public.orders%ROWTYPE;
  suborder_row public.suborders%ROWTYPE;
  item_row public.order_items%ROWTYPE;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT * INTO order_row FROM public.orders WHERE id = NEW.order_id;
    SELECT * INTO suborder_row FROM public.suborders WHERE id = NEW.suborder_id;
    SELECT * INTO item_row FROM public.order_items WHERE id = NEW.order_item_id;

    IF NEW.order_item_id IS NULL OR item_row.id IS NULL THEN
      RAISE EXCEPTION 'Select an order item to return';
    END IF;
    IF order_row.id IS NULL OR order_row.customer_id <> auth.uid() OR NEW.customer_id <> auth.uid() THEN
      RAISE EXCEPTION 'Return request must belong to the signed-in customer';
    END IF;
    IF order_row.order_status <> 'delivered' OR order_row.payment_status <> 'paid' THEN
      RAISE EXCEPTION 'Returns require a delivered and paid order';
    END IF;
    IF suborder_row.id IS NULL OR suborder_row.parent_order_id <> order_row.id OR suborder_row.status <> 'delivered'
      OR suborder_row.vendor_id <> NEW.vendor_id
      OR item_row.order_id <> order_row.id
      OR item_row.suborder_id <> suborder_row.id
      OR item_row.vendor_id <> suborder_row.vendor_id THEN
      RAISE EXCEPTION 'Selected order item is not eligible for this return';
    END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended(NEW.order_item_id::text, 0));
    IF EXISTS (SELECT 1 FROM public.returns r WHERE r.order_item_id = NEW.order_item_id) THEN
      RAISE EXCEPTION 'A return request already exists for this order item';
    END IF;
    NEW.status := 'requested';
    NEW.admin_notes := NULL;
    RETURN NEW;
  END IF;

  IF public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF public.is_approved_vendor()
    AND OLD.vendor_id = public.current_vendor_id()
    AND OLD.admin_notes IS NOT DISTINCT FROM NEW.admin_notes
    AND (OLD.status = 'approved' AND NEW.status = 'picked_up'
      OR OLD.status = 'picked_up' AND NEW.status = 'completed') THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Only administrators may approve or reject return requests';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_validate_customer_return_request ON public.returns;
CREATE TRIGGER trg_validate_customer_return_request
  BEFORE INSERT OR UPDATE ON public.returns
  FOR EACH ROW EXECUTE FUNCTION public.validate_customer_return_request();
