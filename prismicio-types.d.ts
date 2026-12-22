import type * as prismic from "@prismicio/client";

type Simplify<T> = { [KeyType in keyof T]: T[KeyType] };


type PickContentRelationshipFieldData<
	TRelationship extends prismic.CustomTypeModelFetchCustomTypeLevel1 | prismic.CustomTypeModelFetchCustomTypeLevel2 | prismic.CustomTypeModelFetchGroupLevel1 | prismic.CustomTypeModelFetchGroupLevel2,
	TData extends Record<string, prismic.AnyRegularField | prismic.GroupField | prismic.NestedGroupField | prismic.SliceZone>,
	TLang extends string
> = |
	// Content relationship fields
	{
		[TSubRelationship in Extract<
			TRelationship["fields"][number], prismic.CustomTypeModelFetchContentRelationshipLevel1
		> as TSubRelationship["id"]]:
			ContentRelationshipFieldWithData<TSubRelationship["customtypes"], TLang>;
	} &
	// Group
	{
		[TGroup in Extract<
			TRelationship["fields"][number], prismic.CustomTypeModelFetchGroupLevel1 | prismic.CustomTypeModelFetchGroupLevel2
		> as TGroup["id"]]:
			TData[TGroup["id"]] extends prismic.GroupField<infer TGroupData>
				? prismic.GroupField<PickContentRelationshipFieldData<TGroup, TGroupData, TLang>>
				: never
	} &
	// Other fields
	{
		[TFieldKey in Extract<TRelationship["fields"][number], string>]:
			TFieldKey extends keyof TData ? TData[TFieldKey] : never;
	};

type ContentRelationshipFieldWithData<
	TCustomType extends readonly (prismic.CustomTypeModelFetchCustomTypeLevel1 | string)[] | readonly (prismic.CustomTypeModelFetchCustomTypeLevel2 | string)[],
	TLang extends string = string
> = {
	[ID in Exclude<TCustomType[number], string>["id"]]:
		prismic.ContentRelationshipField<
			ID,
			TLang,
			PickContentRelationshipFieldData<
				Extract<TCustomType[number], { id: ID }>,
				Extract<prismic.Content.AllDocumentTypes, { type: ID }>["data"],
				TLang
			>
		>
}[Exclude<TCustomType[number], string>["id"]];

type BlogPostDocumentDataSlicesSlice = TextBlockSlice

/**
 * Content for Blog Post documents
 */
interface BlogPostDocumentData {
	/**
	 * Slice Zone field in *Blog Post*
	 *
	 * - **Field Type**: Slice Zone
	 * - **Placeholder**: *None*
	 * - **API ID Path**: blog_post.slices[]
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/slices
	 */
	slices: prismic.SliceZone<BlogPostDocumentDataSlicesSlice>;/**
	 * Meta Title field in *Blog Post*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: A title of the page used for social media and search engines
	 * - **API ID Path**: blog_post.meta_title
	 * - **Tab**: SEO & Metadata
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	meta_title: prismic.KeyTextField;
	
	/**
	 * Meta Description field in *Blog Post*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: A brief summary of the page
	 * - **API ID Path**: blog_post.meta_description
	 * - **Tab**: SEO & Metadata
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	meta_description: prismic.KeyTextField;
	
	/**
	 * Meta Image field in *Blog Post*
	 *
	 * - **Field Type**: Image
	 * - **Placeholder**: *None*
	 * - **API ID Path**: blog_post.meta_image
	 * - **Tab**: SEO & Metadata
	 * - **Documentation**: https://prismic.io/docs/fields/image
	 */
	meta_image: prismic.ImageField<never>;
}

/**
 * Blog Post document from Prismic
 *
 * - **API ID**: `blog_post`
 * - **Repeatable**: `true`
 * - **Documentation**: https://prismic.io/docs/content-modeling
 *
 * @typeParam Lang - Language API ID of the document.
 */
export type BlogPostDocument<Lang extends string = string> = prismic.PrismicDocumentWithUID<Simplify<BlogPostDocumentData>, "blog_post", Lang>;

type CaseStudyDocumentDataSlicesSlice = ReelVideoSlice | ProfileIntroSlice | CaseStudyGridSlice | PhotoGridSlice | VideoGridSlice | TitleBlockSlice | CreditsSlice | MediaCarouselSlice | MarqueeSlice | RichTextSlice

/**
 * Content for Case study documents
 */
interface CaseStudyDocumentData {
	/**
	 * Title field in *Case study*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: e.g. NBA 2K Mart - Experiential Activations
	 * - **API ID Path**: case_study.title
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	title: prismic.KeyTextField;
	
	/**
	 * Thumbnail (shown on the Producing page) field in *Case study*
	 *
	 * - **Field Type**: Image
	 * - **Placeholder**: *None*
	 * - **API ID Path**: case_study.thumbnail
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/image
	 */
	thumbnail: prismic.ImageField<never>;
	
	/**
	 * Slice Zone field in *Case study*
	 *
	 * - **Field Type**: Slice Zone
	 * - **Placeholder**: *None*
	 * - **API ID Path**: case_study.slices[]
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/slices
	 */
	slices: prismic.SliceZone<CaseStudyDocumentDataSlicesSlice>;/**
	 * Meta Title field in *Case study*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: A title of the page used for social media and search engines
	 * - **API ID Path**: case_study.meta_title
	 * - **Tab**: SEO & Metadata
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	meta_title: prismic.KeyTextField;
	
	/**
	 * Meta Description field in *Case study*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: A brief summary of the page
	 * - **API ID Path**: case_study.meta_description
	 * - **Tab**: SEO & Metadata
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	meta_description: prismic.KeyTextField;
	
	/**
	 * Meta Image field in *Case study*
	 *
	 * - **Field Type**: Image
	 * - **Placeholder**: *None*
	 * - **API ID Path**: case_study.meta_image
	 * - **Tab**: SEO & Metadata
	 * - **Documentation**: https://prismic.io/docs/fields/image
	 */
	meta_image: prismic.ImageField<never>;
}

/**
 * Case study document from Prismic
 *
 * - **API ID**: `case_study`
 * - **Repeatable**: `true`
 * - **Documentation**: https://prismic.io/docs/content-modeling
 *
 * @typeParam Lang - Language API ID of the document.
 */
export type CaseStudyDocument<Lang extends string = string> = prismic.PrismicDocumentWithUID<Simplify<CaseStudyDocumentData>, "case_study", Lang>;

/**
 * Item in *form replies → replies*
 */
export interface FormRepliesDocumentDataRepliesItem {
	/**
	 * form field in *form replies → replies*
	 *
	 * - **Field Type**: Select
	 * - **Placeholder**: Pick the form this reply answers — one row per form
	 * - **API ID Path**: form_replies.replies[].form_type
	 * - **Documentation**: https://prismic.io/docs/fields/select
	 */
	form_type: prismic.SelectField<"contact" | "inquiry" | "newsletter" | "rsvp" | "reserve">;
	
	/**
	 * subject field in *form replies → replies*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: Subject line of the email the visitor receives
	 * - **API ID Path**: form_replies.replies[].subject
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	subject: prismic.KeyTextField;
	
	/**
	 * body field in *form replies → replies*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: What the visitor reads. Bold, italic, links and lists are sent; other formatting is not.
	 * - **API ID Path**: form_replies.replies[].body
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	body: prismic.RichTextField;
}

/**
 * Content for form replies documents
 */
interface FormRepliesDocumentData {
	/**
	 * replies field in *form replies*
	 *
	 * - **Field Type**: Group
	 * - **Placeholder**: *None*
	 * - **API ID Path**: form_replies.replies[]
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/repeatable-group
	 */
	replies: prismic.GroupField<Simplify<FormRepliesDocumentDataRepliesItem>>;
	
	/**
	 * signature field in *form replies*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: Sign-off appended to every reply, whatever the form
	 * - **API ID Path**: form_replies.signature
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	signature: prismic.RichTextField;
}

/**
 * form replies document from Prismic
 *
 * - **API ID**: `form_replies`
 * - **Repeatable**: `false`
 * - **Documentation**: https://prismic.io/docs/content-modeling
 *
 * @typeParam Lang - Language API ID of the document.
 */
export type FormRepliesDocument<Lang extends string = string> = prismic.PrismicDocumentWithoutUID<Simplify<FormRepliesDocumentData>, "form_replies", Lang>;

type PageDocumentDataSlicesSlice = RichTextSlice | ReelVideoSlice | ProfileIntroSlice | CaseStudyGridSlice | PhotoGridSlice | VideoGridSlice | TitleBlockSlice | CreditsSlice | MediaCarouselSlice | MarqueeSlice

/**
 * Content for Page documents
 */
interface PageDocumentData {
	/**
	 * Title field in *Page*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: page.title
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	title: prismic.RichTextField;
	
	/**
	 * Slice Zone field in *Page*
	 *
	 * - **Field Type**: Slice Zone
	 * - **Placeholder**: *None*
	 * - **API ID Path**: page.slices[]
	 * - **Tab**: Main
	 * - **Documentation**: https://prismic.io/docs/slices
	 */
	slices: prismic.SliceZone<PageDocumentDataSlicesSlice>;/**
	 * Meta Title field in *Page*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: A title of the page used for social media and search engines
	 * - **API ID Path**: page.meta_title
	 * - **Tab**: SEO & Metadata
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	meta_title: prismic.KeyTextField;
	
	/**
	 * Meta Description field in *Page*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: A brief summary of the page
	 * - **API ID Path**: page.meta_description
	 * - **Tab**: SEO & Metadata
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	meta_description: prismic.KeyTextField;
	
	/**
	 * Meta Image field in *Page*
	 *
	 * - **Field Type**: Image
	 * - **Placeholder**: *None*
	 * - **API ID Path**: page.meta_image
	 * - **Tab**: SEO & Metadata
	 * - **Documentation**: https://prismic.io/docs/fields/image
	 */
	meta_image: prismic.ImageField<never>;
}

/**
 * Page document from Prismic
 *
 * - **API ID**: `page`
 * - **Repeatable**: `true`
 * - **Documentation**: https://prismic.io/docs/content-modeling
 *
 * @typeParam Lang - Language API ID of the document.
 */
export type PageDocument<Lang extends string = string> = prismic.PrismicDocumentWithUID<Simplify<PageDocumentData>, "page", Lang>;

export type AllDocumentTypes = BlogPostDocument | CaseStudyDocument | FormRepliesDocument | PageDocument;

/**
 * Item in *Accordion → Default → Primary → items*
 */
export interface AccordionSliceDefaultPrimaryItemsItem {
	/**
	 * title field in *Accordion → Default → Primary → items*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: e.g. About the project
	 * - **API ID Path**: accordion.default.primary.items[].title
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	title: prismic.KeyTextField;
	
	/**
	 * body field in *Accordion → Default → Primary → items*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: accordion.default.primary.items[].body
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	body: prismic.KeyTextField;
}

/**
 * Primary content in *Accordion → Default → Primary*
 */
export interface AccordionSliceDefaultPrimary {
	/**
	 * items field in *Accordion → Default → Primary*
	 *
	 * - **Field Type**: Group
	 * - **Placeholder**: *None*
	 * - **API ID Path**: accordion.default.primary.items[]
	 * - **Documentation**: https://prismic.io/docs/fields/repeatable-group
	 */
	items: prismic.GroupField<Simplify<AccordionSliceDefaultPrimaryItemsItem>>;
	
	/**
	 * allowMultiple field in *Accordion → Default → Primary*
	 *
	 * - **Field Type**: Boolean
	 * - **Placeholder**: *None*
	 * - **Default Value**: true
	 * - **API ID Path**: accordion.default.primary.allowMultiple
	 * - **Documentation**: https://prismic.io/docs/fields/boolean
	 */
	allowMultiple: prismic.BooleanField;
}

/**
 * Default variation for Accordion Slice
 *
 * - **API ID**: `default`
 * - **Description**: A list of collapsible disclosure items
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type AccordionSliceDefault = prismic.SharedSliceVariation<"default", Simplify<AccordionSliceDefaultPrimary>, never>;

/**
 * Slice variation for *Accordion*
 */
type AccordionSliceVariation = AccordionSliceDefault

/**
 * Accordion Shared Slice
 *
 * - **API ID**: `accordion`
 * - **Description**: Accordion
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type AccordionSlice = prismic.SharedSlice<"accordion", AccordionSliceVariation>;

/**
 * Item in *CaseStudyGrid → Default → Primary → Case studies*
 */
export interface CaseStudyGridSliceDefaultPrimaryCaseStudiesItem {
	/**
	 * Case study field in *CaseStudyGrid → Default → Primary → Case studies*
	 *
	 * - **Field Type**: Content Relationship
	 * - **Placeholder**: *None*
	 * - **API ID Path**: case_study_grid.default.primary.case_studies[].case_study
	 * - **Documentation**: https://prismic.io/docs/fields/content-relationship
	 */
	case_study: ContentRelationshipFieldWithData<[{"id":"case_study","fields":["title","thumbnail"]}]>;
}

/**
 * Primary content in *CaseStudyGrid → Default → Primary*
 */
export interface CaseStudyGridSliceDefaultPrimary {
	/**
	 * Eyebrow field in *CaseStudyGrid → Default → Primary*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: e.g. Selected Case Studies & Franchises
	 * - **API ID Path**: case_study_grid.default.primary.eyebrow
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	eyebrow: prismic.KeyTextField;
	
	/**
	 * Intro field in *CaseStudyGrid → Default → Primary*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: case_study_grid.default.primary.intro
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	intro: prismic.RichTextField;
	
	/**
	 * Case studies field in *CaseStudyGrid → Default → Primary*
	 *
	 * - **Field Type**: Group
	 * - **Placeholder**: *None*
	 * - **API ID Path**: case_study_grid.default.primary.case_studies[]
	 * - **Documentation**: https://prismic.io/docs/fields/repeatable-group
	 */
	case_studies: prismic.GroupField<Simplify<CaseStudyGridSliceDefaultPrimaryCaseStudiesItem>>;
}

/**
 * Default variation for CaseStudyGrid Slice
 *
 * - **API ID**: `default`
 * - **Description**: An intro band and a grid of case studies (the Producing page)
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type CaseStudyGridSliceDefault = prismic.SharedSliceVariation<"default", Simplify<CaseStudyGridSliceDefaultPrimary>, never>;

/**
 * Slice variation for *CaseStudyGrid*
 */
type CaseStudyGridSliceVariation = CaseStudyGridSliceDefault

/**
 * CaseStudyGrid Shared Slice
 *
 * - **API ID**: `case_study_grid`
 * - **Description**: An intro band and a grid of case studies (the Producing page)
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type CaseStudyGridSlice = prismic.SharedSlice<"case_study_grid", CaseStudyGridSliceVariation>;

/**
 * Item in *Credits → Default → Primary → Credits*
 */
export interface CreditsSliceDefaultPrimaryCreditsItem {
	/**
	 * Role field in *Credits → Default → Primary → Credits*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: e.g. Director
	 * - **API ID Path**: credits.default.primary.credits[].role
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	role: prismic.KeyTextField;
	
	/**
	 * Name field in *Credits → Default → Primary → Credits*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: credits.default.primary.credits[].name
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	name: prismic.KeyTextField;
}

/**
 * Primary content in *Credits → Default → Primary*
 */
export interface CreditsSliceDefaultPrimary {
	/**
	 * Heading (optional) field in *Credits → Default → Primary*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: credits.default.primary.heading
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	heading: prismic.KeyTextField;
	
	/**
	 * Credits field in *Credits → Default → Primary*
	 *
	 * - **Field Type**: Group
	 * - **Placeholder**: *None*
	 * - **API ID Path**: credits.default.primary.credits[]
	 * - **Documentation**: https://prismic.io/docs/fields/repeatable-group
	 */
	credits: prismic.GroupField<Simplify<CreditsSliceDefaultPrimaryCreditsItem>>;
}

/**
 * Default variation for Credits Slice
 *
 * - **API ID**: `default`
 * - **Description**: A list of roles and names
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type CreditsSliceDefault = prismic.SharedSliceVariation<"default", Simplify<CreditsSliceDefaultPrimary>, never>;

/**
 * Slice variation for *Credits*
 */
type CreditsSliceVariation = CreditsSliceDefault

/**
 * Credits Shared Slice
 *
 * - **API ID**: `credits`
 * - **Description**: A list of roles and names
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type CreditsSlice = prismic.SharedSlice<"credits", CreditsSliceVariation>;

/**
 * Primary content in *CtaBanner → Default → Primary*
 */
export interface CtaBannerSliceDefaultPrimary {
	/**
	 * heading field in *CtaBanner → Default → Primary*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: e.g. Ready to start your project?
	 * - **API ID Path**: cta_banner.default.primary.heading
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	heading: prismic.RichTextField;
	
	/**
	 * buttonLabel field in *CtaBanner → Default → Primary*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: e.g. Talk with us
	 * - **API ID Path**: cta_banner.default.primary.buttonLabel
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	buttonLabel: prismic.KeyTextField;
	
	/**
	 * buttonLink field in *CtaBanner → Default → Primary*
	 *
	 * - **Field Type**: Link
	 * - **Placeholder**: *None*
	 * - **API ID Path**: cta_banner.default.primary.buttonLink
	 * - **Documentation**: https://prismic.io/docs/fields/link
	 */
	buttonLink: prismic.LinkField<string, string, unknown, prismic.FieldState, never>;
	
	/**
	 * background (theme token) field in *CtaBanner → Default → Primary*
	 *
	 * - **Field Type**: Select
	 * - **Placeholder**: *None*
	 * - **Default Value**: light
	 * - **API ID Path**: cta_banner.default.primary.background
	 * - **Documentation**: https://prismic.io/docs/fields/select
	 */
	background: prismic.SelectField<"light" | "dark" | "white", "filled">;
}

/**
 * Default variation for CtaBanner Slice
 *
 * - **API ID**: `default`
 * - **Description**: Full-bleed band with a headline and one call-to-action link
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type CtaBannerSliceDefault = prismic.SharedSliceVariation<"default", Simplify<CtaBannerSliceDefaultPrimary>, never>;

/**
 * Slice variation for *CtaBanner*
 */
type CtaBannerSliceVariation = CtaBannerSliceDefault

/**
 * CtaBanner Shared Slice
 *
 * - **API ID**: `cta_banner`
 * - **Description**: CtaBanner
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type CtaBannerSlice = prismic.SharedSlice<"cta_banner", CtaBannerSliceVariation>;

/**
 * Primary content in *Hero → Default → Primary*
 */
export interface HeroSliceDefaultPrimary {
	/**
	 * heading field in *Hero → Default → Primary*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: hero.default.primary.heading
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	heading: prismic.RichTextField;
	
	/**
	 * body field in *Hero → Default → Primary*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: hero.default.primary.body
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	body: prismic.RichTextField;
	
	/**
	 * background_image field in *Hero → Default → Primary*
	 *
	 * - **Field Type**: Image
	 * - **Placeholder**: *None*
	 * - **API ID Path**: hero.default.primary.background_image
	 * - **Documentation**: https://prismic.io/docs/fields/image
	 */
	background_image: prismic.ImageField<never>;
	
	/**
	 * cta_label field in *Hero → Default → Primary*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: hero.default.primary.cta_label
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	cta_label: prismic.KeyTextField;
	
	/**
	 * cta_link field in *Hero → Default → Primary*
	 *
	 * - **Field Type**: Link
	 * - **Placeholder**: *None*
	 * - **API ID Path**: hero.default.primary.cta_link
	 * - **Documentation**: https://prismic.io/docs/fields/link
	 */
	cta_link: prismic.LinkField<string, string, unknown, prismic.FieldState, never>;
}

/**
 * Default variation for Hero Slice
 *
 * - **API ID**: `default`
 * - **Description**: Background image with heading, body, and CTA
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type HeroSliceDefault = prismic.SharedSliceVariation<"default", Simplify<HeroSliceDefaultPrimary>, never>;

/**
 * Slice variation for *Hero*
 */
type HeroSliceVariation = HeroSliceDefault

/**
 * Hero Shared Slice
 *
 * - **API ID**: `hero`
 * - **Description**: Full-bleed hero with background media and heading/CTA
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type HeroSlice = prismic.SharedSlice<"hero", HeroSliceVariation>;

/**
 * Primary content in *LeadText → Default → Primary*
 */
export interface LeadTextSliceDefaultPrimary {
	/**
	 * eyebrow field in *LeadText → Default → Primary*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: e.g. The Challenge
	 * - **API ID Path**: lead_text.default.primary.eyebrow
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	eyebrow: prismic.KeyTextField;
	
	/**
	 * body field in *LeadText → Default → Primary*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: lead_text.default.primary.body
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	body: prismic.RichTextField;
}

/**
 * Default variation for LeadText Slice
 *
 * - **API ID**: `default`
 * - **Description**: An eyebrow label above a lead paragraph
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type LeadTextSliceDefault = prismic.SharedSliceVariation<"default", Simplify<LeadTextSliceDefaultPrimary>, never>;

/**
 * Slice variation for *LeadText*
 */
type LeadTextSliceVariation = LeadTextSliceDefault

/**
 * LeadText Shared Slice
 *
 * - **API ID**: `lead_text`
 * - **Description**: LeadText
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type LeadTextSlice = prismic.SharedSlice<"lead_text", LeadTextSliceVariation>;

/**
 * Primary content in *Marquee → Default → Primary*
 */
export interface MarqueeSliceDefaultPrimary {
	/**
	 * Text field in *Marquee → Default → Primary*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: e.g. television series
	 * - **API ID Path**: marquee.default.primary.text
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	text: prismic.KeyTextField;
}

/**
 * Default variation for Marquee Slice
 *
 * - **API ID**: `default`
 * - **Description**: A line of text that scrolls across the screen
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type MarqueeSliceDefault = prismic.SharedSliceVariation<"default", Simplify<MarqueeSliceDefaultPrimary>, never>;

/**
 * Slice variation for *Marquee*
 */
type MarqueeSliceVariation = MarqueeSliceDefault

/**
 * Marquee Shared Slice
 *
 * - **API ID**: `marquee`
 * - **Description**: A line of text that scrolls across the screen
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type MarqueeSlice = prismic.SharedSlice<"marquee", MarqueeSliceVariation>;

/**
 * Item in *MediaCarousel → Default → Primary → Slides*
 */
export interface MediaCarouselSliceDefaultPrimarySlidesItem {
	/**
	 * Image field in *MediaCarousel → Default → Primary → Slides*
	 *
	 * - **Field Type**: Image
	 * - **Placeholder**: *None*
	 * - **API ID Path**: media_carousel.default.primary.slides[].image
	 * - **Documentation**: https://prismic.io/docs/fields/image
	 */
	image: prismic.ImageField<never>;
	
	/**
	 * Caption field in *MediaCarousel → Default → Primary → Slides*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: media_carousel.default.primary.slides[].caption
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	caption: prismic.KeyTextField;
	
	/**
	 * Link (optional) field in *MediaCarousel → Default → Primary → Slides*
	 *
	 * - **Field Type**: Link
	 * - **Placeholder**: *None*
	 * - **API ID Path**: media_carousel.default.primary.slides[].link
	 * - **Documentation**: https://prismic.io/docs/fields/link
	 */
	link: prismic.LinkField<string, string, unknown, prismic.FieldState, never>;
}

/**
 * Primary content in *MediaCarousel → Default → Primary*
 */
export interface MediaCarouselSliceDefaultPrimary {
	/**
	 * Carousel name field in *MediaCarousel → Default → Primary*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: Names the carousel for screen readers, e.g. Livestreams
	 * - **API ID Path**: media_carousel.default.primary.label
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	label: prismic.KeyTextField;
	
	/**
	 * Slides field in *MediaCarousel → Default → Primary*
	 *
	 * - **Field Type**: Group
	 * - **Placeholder**: *None*
	 * - **API ID Path**: media_carousel.default.primary.slides[]
	 * - **Documentation**: https://prismic.io/docs/fields/repeatable-group
	 */
	slides: prismic.GroupField<Simplify<MediaCarouselSliceDefaultPrimarySlidesItem>>;
}

/**
 * Default variation for MediaCarousel Slice
 *
 * - **API ID**: `default`
 * - **Description**: A carousel of images with captions
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type MediaCarouselSliceDefault = prismic.SharedSliceVariation<"default", Simplify<MediaCarouselSliceDefaultPrimary>, never>;

/**
 * Slice variation for *MediaCarousel*
 */
type MediaCarouselSliceVariation = MediaCarouselSliceDefault

/**
 * MediaCarousel Shared Slice
 *
 * - **API ID**: `media_carousel`
 * - **Description**: A carousel of images with captions
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type MediaCarouselSlice = prismic.SharedSlice<"media_carousel", MediaCarouselSliceVariation>;

/**
 * Primary content in *MediaText → Image Right → Primary*
 */
export interface MediaTextSliceImageRightPrimary {
	/**
	 * heading field in *MediaText → Image Right → Primary*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: media_text.imageRight.primary.heading
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	heading: prismic.RichTextField;
	
	/**
	 * body field in *MediaText → Image Right → Primary*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: media_text.imageRight.primary.body
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	body: prismic.RichTextField;
	
	/**
	 * media field in *MediaText → Image Right → Primary*
	 *
	 * - **Field Type**: Image
	 * - **Placeholder**: *None*
	 * - **API ID Path**: media_text.imageRight.primary.media
	 * - **Documentation**: https://prismic.io/docs/fields/image
	 */
	media: prismic.ImageField<never>;
}

/**
 * Image Right variation for MediaText Slice
 *
 * - **API ID**: `imageRight`
 * - **Description**: Media on the right, text on the left
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type MediaTextSliceImageRight = prismic.SharedSliceVariation<"imageRight", Simplify<MediaTextSliceImageRightPrimary>, never>;

/**
 * Primary content in *MediaText → Image Left → Primary*
 */
export interface MediaTextSliceImageLeftPrimary {
	/**
	 * heading field in *MediaText → Image Left → Primary*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: media_text.imageLeft.primary.heading
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	heading: prismic.RichTextField;
	
	/**
	 * body field in *MediaText → Image Left → Primary*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: media_text.imageLeft.primary.body
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	body: prismic.RichTextField;
	
	/**
	 * media field in *MediaText → Image Left → Primary*
	 *
	 * - **Field Type**: Image
	 * - **Placeholder**: *None*
	 * - **API ID Path**: media_text.imageLeft.primary.media
	 * - **Documentation**: https://prismic.io/docs/fields/image
	 */
	media: prismic.ImageField<never>;
}

/**
 * Image Left variation for MediaText Slice
 *
 * - **API ID**: `imageLeft`
 * - **Description**: Media on the left, text on the right
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type MediaTextSliceImageLeft = prismic.SharedSliceVariation<"imageLeft", Simplify<MediaTextSliceImageLeftPrimary>, never>;

/**
 * Slice variation for *MediaText*
 */
type MediaTextSliceVariation = MediaTextSliceImageRight | MediaTextSliceImageLeft

/**
 * MediaText Shared Slice
 *
 * - **API ID**: `media_text`
 * - **Description**: Image/video beside rich text
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type MediaTextSlice = prismic.SharedSlice<"media_text", MediaTextSliceVariation>;

/**
 * Item in *PhotoGrid → Default → Primary → Photos*
 */
export interface PhotoGridSliceDefaultPrimaryPhotosItem {
	/**
	 * Image field in *PhotoGrid → Default → Primary → Photos*
	 *
	 * - **Field Type**: Image
	 * - **Placeholder**: *None*
	 * - **API ID Path**: photo_grid.default.primary.photos[].image
	 * - **Documentation**: https://prismic.io/docs/fields/image
	 */
	image: prismic.ImageField<never>;
	
	/**
	 * Caption field in *PhotoGrid → Default → Primary → Photos*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: photo_grid.default.primary.photos[].caption
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	caption: prismic.KeyTextField;
	
	/**
	 * Size (feature: a row of its own, original crop only; auto and standard share rows) field in *PhotoGrid → Default → Primary → Photos*
	 *
	 * - **Field Type**: Select
	 * - **Placeholder**: *None*
	 * - **Default Value**: auto
	 * - **API ID Path**: photo_grid.default.primary.photos[].size
	 * - **Documentation**: https://prismic.io/docs/fields/select
	 */
	size: prismic.SelectField<"auto" | "feature" | "standard", "filled">;
}

/**
 * Primary content in *PhotoGrid → Default → Primary*
 */
export interface PhotoGridSliceDefaultPrimary {
	/**
	 * Heading (optional, for screen readers if blank) field in *PhotoGrid → Default → Primary*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: photo_grid.default.primary.heading
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	heading: prismic.KeyTextField;
	
	/**
	 * Columns on wide screens (cropped grids only) field in *PhotoGrid → Default → Primary*
	 *
	 * - **Field Type**: Select
	 * - **Placeholder**: *None*
	 * - **Default Value**: 3
	 * - **API ID Path**: photo_grid.default.primary.columns
	 * - **Documentation**: https://prismic.io/docs/fields/select
	 */
	columns: prismic.SelectField<"2" | "3" | "4" | "6", "filled">;
	
	/**
	 * Crop (original keeps each photo's shape, in rows) field in *PhotoGrid → Default → Primary*
	 *
	 * - **Field Type**: Select
	 * - **Placeholder**: *None*
	 * - **Default Value**: original
	 * - **API ID Path**: photo_grid.default.primary.aspect
	 * - **Documentation**: https://prismic.io/docs/fields/select
	 */
	aspect: prismic.SelectField<"original" | "portrait" | "landscape" | "square", "filled">;
	
	/**
	 * Photos field in *PhotoGrid → Default → Primary*
	 *
	 * - **Field Type**: Group
	 * - **Placeholder**: *None*
	 * - **API ID Path**: photo_grid.default.primary.photos[]
	 * - **Documentation**: https://prismic.io/docs/fields/repeatable-group
	 */
	photos: prismic.GroupField<Simplify<PhotoGridSliceDefaultPrimaryPhotosItem>>;
}

/**
 * Default variation for PhotoGrid Slice
 *
 * - **API ID**: `default`
 * - **Description**: A grid of photos that open larger when clicked
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type PhotoGridSliceDefault = prismic.SharedSliceVariation<"default", Simplify<PhotoGridSliceDefaultPrimary>, never>;

/**
 * Slice variation for *PhotoGrid*
 */
type PhotoGridSliceVariation = PhotoGridSliceDefault

/**
 * PhotoGrid Shared Slice
 *
 * - **API ID**: `photo_grid`
 * - **Description**: A grid of photos that open larger when clicked
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type PhotoGridSlice = prismic.SharedSlice<"photo_grid", PhotoGridSliceVariation>;

/**
 * Item in *ProfileIntro → Default → Primary → Accordion sections*
 */
export interface ProfileIntroSliceDefaultPrimarySectionsItem {
	/**
	 * Label field in *ProfileIntro → Default → Primary → Accordion sections*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: e.g. Experience
	 * - **API ID Path**: profile_intro.default.primary.sections[].label
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	label: prismic.KeyTextField;
	
	/**
	 * Body field in *ProfileIntro → Default → Primary → Accordion sections*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: profile_intro.default.primary.sections[].body
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	body: prismic.RichTextField;
}

/**
 * Primary content in *ProfileIntro → Default → Primary*
 */
export interface ProfileIntroSliceDefaultPrimary {
	/**
	 * Photo field in *ProfileIntro → Default → Primary*
	 *
	 * - **Field Type**: Image
	 * - **Placeholder**: *None*
	 * - **API ID Path**: profile_intro.default.primary.photo
	 * - **Documentation**: https://prismic.io/docs/fields/image
	 */
	photo: prismic.ImageField<never>;
	
	/**
	 * Headlines (one per paragraph) field in *ProfileIntro → Default → Primary*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: profile_intro.default.primary.headline
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	headline: prismic.RichTextField;
	
	/**
	 * Accordion sections field in *ProfileIntro → Default → Primary*
	 *
	 * - **Field Type**: Group
	 * - **Placeholder**: *None*
	 * - **API ID Path**: profile_intro.default.primary.sections[]
	 * - **Documentation**: https://prismic.io/docs/fields/repeatable-group
	 */
	sections: prismic.GroupField<Simplify<ProfileIntroSliceDefaultPrimarySectionsItem>>;
}

/**
 * Default variation for ProfileIntro Slice
 *
 * - **API ID**: `default`
 * - **Description**: A photo, display headlines and accordions (the About page)
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type ProfileIntroSliceDefault = prismic.SharedSliceVariation<"default", Simplify<ProfileIntroSliceDefaultPrimary>, never>;

/**
 * Slice variation for *ProfileIntro*
 */
type ProfileIntroSliceVariation = ProfileIntroSliceDefault

/**
 * ProfileIntro Shared Slice
 *
 * - **API ID**: `profile_intro`
 * - **Description**: A photo, display headlines and accordions (the About page)
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type ProfileIntroSlice = prismic.SharedSlice<"profile_intro", ProfileIntroSliceVariation>;

/**
 * Primary content in *ReelVideo → Default → Primary*
 */
export interface ReelVideoSliceDefaultPrimary {
	/**
	 * Title field in *ReelVideo → Default → Primary*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: Names the video for screen readers, e.g. Julia Johnson Producing Reel
	 * - **API ID Path**: reel_video.default.primary.title
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	title: prismic.KeyTextField;
	
	/**
	 * Video file field in *ReelVideo → Default → Primary*
	 *
	 * - **Field Type**: Link
	 * - **Placeholder**: Upload to the Media Library, or paste the file's web address (https://…/video.mp4)
	 * - **API ID Path**: reel_video.default.primary.video
	 * - **Documentation**: https://prismic.io/docs/fields/link
	 */
	video: prismic.LinkField<string, string, unknown, prismic.FieldState, never>;
	
	/**
	 * Poster field in *ReelVideo → Default → Primary*
	 *
	 * - **Field Type**: Image
	 * - **Placeholder**: *None*
	 * - **API ID Path**: reel_video.default.primary.poster
	 * - **Documentation**: https://prismic.io/docs/fields/image
	 */
	poster: prismic.ImageField<never>;
	
	/**
	 * Captions (.vtt file) field in *ReelVideo → Default → Primary*
	 *
	 * - **Field Type**: Link to Media
	 * - **Placeholder**: *None*
	 * - **API ID Path**: reel_video.default.primary.captions
	 * - **Documentation**: https://prismic.io/docs/fields/link-to-media
	 */
	captions: prismic.LinkToMediaField<prismic.FieldState, never>;
}

/**
 * Default variation for ReelVideo Slice
 *
 * - **API ID**: `default`
 * - **Description**: A single click-to-play video in a white frame (the home reel)
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type ReelVideoSliceDefault = prismic.SharedSliceVariation<"default", Simplify<ReelVideoSliceDefaultPrimary>, never>;

/**
 * Slice variation for *ReelVideo*
 */
type ReelVideoSliceVariation = ReelVideoSliceDefault

/**
 * ReelVideo Shared Slice
 *
 * - **API ID**: `reel_video`
 * - **Description**: A single click-to-play video in a white frame (the home reel)
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type ReelVideoSlice = prismic.SharedSlice<"reel_video", ReelVideoSliceVariation>;

/**
 * Primary content in *RichText → Default → Primary*
 */
export interface RichTextSliceDefaultPrimary {
	/**
	 * content field in *RichText → Default → Primary*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: rich_text.default.primary.content
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	content: prismic.RichTextField;
}

/**
 * Default variation for RichText Slice
 *
 * - **API ID**: `default`
 * - **Description**: Default
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type RichTextSliceDefault = prismic.SharedSliceVariation<"default", Simplify<RichTextSliceDefaultPrimary>, never>;

/**
 * Slice variation for *RichText*
 */
type RichTextSliceVariation = RichTextSliceDefault

/**
 * RichText Shared Slice
 *
 * - **API ID**: `rich_text`
 * - **Description**: RichText
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type RichTextSlice = prismic.SharedSlice<"rich_text", RichTextSliceVariation>;

/**
 * Primary content in *SectionGrid → Default → Primary*
 */
export interface SectionGridSliceDefaultPrimary {
	/**
	 * heading field in *SectionGrid → Default → Primary*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: section_grid.default.primary.heading
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	heading: prismic.RichTextField;
	
	/**
	 * columns field in *SectionGrid → Default → Primary*
	 *
	 * - **Field Type**: Number
	 * - **Placeholder**: 3
	 * - **API ID Path**: section_grid.default.primary.columns
	 * - **Documentation**: https://prismic.io/docs/fields/number
	 */
	columns: prismic.NumberField;
}

/**
 * Primary content in *SectionGrid → Items*
 */
export interface SectionGridSliceDefaultItem {
	/**
	 * item_heading field in *SectionGrid → Items*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: section_grid.items[].item_heading
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	item_heading: prismic.RichTextField;
	
	/**
	 * item_body field in *SectionGrid → Items*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: section_grid.items[].item_body
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	item_body: prismic.RichTextField;
	
	/**
	 * item_media field in *SectionGrid → Items*
	 *
	 * - **Field Type**: Image
	 * - **Placeholder**: *None*
	 * - **API ID Path**: section_grid.items[].item_media
	 * - **Documentation**: https://prismic.io/docs/fields/image
	 */
	item_media: prismic.ImageField<never>;
	
	/**
	 * item_link field in *SectionGrid → Items*
	 *
	 * - **Field Type**: Link
	 * - **Placeholder**: *None*
	 * - **API ID Path**: section_grid.items[].item_link
	 * - **Documentation**: https://prismic.io/docs/fields/link
	 */
	item_link: prismic.LinkField<string, string, unknown, prismic.FieldState, never>;
}

/**
 * Default variation for SectionGrid Slice
 *
 * - **API ID**: `default`
 * - **Description**: Heading plus a grid of item cards
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type SectionGridSliceDefault = prismic.SharedSliceVariation<"default", Simplify<SectionGridSliceDefaultPrimary>, Simplify<SectionGridSliceDefaultItem>>;

/**
 * Slice variation for *SectionGrid*
 */
type SectionGridSliceVariation = SectionGridSliceDefault

/**
 * SectionGrid Shared Slice
 *
 * - **API ID**: `section_grid`
 * - **Description**: N-column grid of card items
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type SectionGridSlice = prismic.SharedSlice<"section_grid", SectionGridSliceVariation>;

/**
 * Primary content in *Testimonial → Default → Primary*
 */
export interface TestimonialSliceDefaultPrimary {
	/**
	 * label field in *Testimonial → Default → Primary*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: e.g. What clients are saying
	 * - **API ID Path**: testimonial.default.primary.label
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	label: prismic.KeyTextField;
	
	/**
	 * quote field in *Testimonial → Default → Primary*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: Quote text WITHOUT the “ ” marks — the component draws them
	 * - **API ID Path**: testimonial.default.primary.quote
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	quote: prismic.KeyTextField;
	
	/**
	 * name field in *Testimonial → Default → Primary*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: e.g. Dana Whitfield
	 * - **API ID Path**: testimonial.default.primary.name
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	name: prismic.KeyTextField;
	
	/**
	 * role field in *Testimonial → Default → Primary*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: e.g. Director of Operations, Northgate
	 * - **API ID Path**: testimonial.default.primary.role
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	role: prismic.KeyTextField;
	
	/**
	 * avatar field in *Testimonial → Default → Primary*
	 *
	 * - **Field Type**: Image
	 * - **Placeholder**: *None*
	 * - **API ID Path**: testimonial.default.primary.avatar
	 * - **Documentation**: https://prismic.io/docs/fields/image
	 */
	avatar: prismic.ImageField<never>;
}

/**
 * Default variation for Testimonial Slice
 *
 * - **API ID**: `default`
 * - **Description**: An attributed pull quote with an optional avatar/name/role credit
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type TestimonialSliceDefault = prismic.SharedSliceVariation<"default", Simplify<TestimonialSliceDefaultPrimary>, never>;

/**
 * Slice variation for *Testimonial*
 */
type TestimonialSliceVariation = TestimonialSliceDefault

/**
 * Testimonial Shared Slice
 *
 * - **API ID**: `testimonial`
 * - **Description**: Testimonial
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type TestimonialSlice = prismic.SharedSlice<"testimonial", TestimonialSliceVariation>;

/**
 * Primary content in *Text Block → Default → Primary*
 */
export interface TextBlockSliceDefaultPrimary {
	/**
	 * Text field in *Text Block → Default → Primary*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: text_block.default.primary.text
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	text: prismic.RichTextField;
}

/**
 * Default variation for Text Block Slice
 *
 * - **API ID**: `default`
 * - **Description**: Default
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type TextBlockSliceDefault = prismic.SharedSliceVariation<"default", Simplify<TextBlockSliceDefaultPrimary>, never>;

/**
 * Slice variation for *Text Block*
 */
type TextBlockSliceVariation = TextBlockSliceDefault

/**
 * Text Block Shared Slice
 *
 * - **API ID**: `text_block`
 * - **Description**: *None*
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type TextBlockSlice = prismic.SharedSlice<"text_block", TextBlockSliceVariation>;

/**
 * Item in *TextColumns → Default → Primary → columns*
 */
export interface TextColumnsSliceDefaultPrimaryColumnsItem {
	/**
	 * title field in *TextColumns → Default → Primary → columns*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: text_columns.default.primary.columns[].title
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	title: prismic.KeyTextField;
	
	/**
	 * body field in *TextColumns → Default → Primary → columns*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: text_columns.default.primary.columns[].body
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	body: prismic.RichTextField;
}

/**
 * Primary content in *TextColumns → Default → Primary*
 */
export interface TextColumnsSliceDefaultPrimary {
	/**
	 * eyebrow field in *TextColumns → Default → Primary*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: e.g. Our Solution
	 * - **API ID Path**: text_columns.default.primary.eyebrow
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	eyebrow: prismic.KeyTextField;
	
	/**
	 * hasTopRule field in *TextColumns → Default → Primary*
	 *
	 * - **Field Type**: Boolean
	 * - **Placeholder**: *None*
	 * - **Default Value**: true
	 * - **API ID Path**: text_columns.default.primary.hasTopRule
	 * - **Documentation**: https://prismic.io/docs/fields/boolean
	 */
	hasTopRule: prismic.BooleanField;
	
	/**
	 * desktopColumns field in *TextColumns → Default → Primary*
	 *
	 * - **Field Type**: Select
	 * - **Placeholder**: *None*
	 * - **Default Value**: 3
	 * - **API ID Path**: text_columns.default.primary.desktopColumns
	 * - **Documentation**: https://prismic.io/docs/fields/select
	 */
	desktopColumns: prismic.SelectField<"2" | "3" | "4", "filled">;
	
	/**
	 * columns field in *TextColumns → Default → Primary*
	 *
	 * - **Field Type**: Group
	 * - **Placeholder**: *None*
	 * - **API ID Path**: text_columns.default.primary.columns[]
	 * - **Documentation**: https://prismic.io/docs/fields/repeatable-group
	 */
	columns: prismic.GroupField<Simplify<TextColumnsSliceDefaultPrimaryColumnsItem>>;
}

/**
 * Default variation for TextColumns Slice
 *
 * - **API ID**: `default`
 * - **Description**: An eyebrow, an optional rule, and a row of text columns
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type TextColumnsSliceDefault = prismic.SharedSliceVariation<"default", Simplify<TextColumnsSliceDefaultPrimary>, never>;

/**
 * Slice variation for *TextColumns*
 */
type TextColumnsSliceVariation = TextColumnsSliceDefault

/**
 * TextColumns Shared Slice
 *
 * - **API ID**: `text_columns`
 * - **Description**: TextColumns
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type TextColumnsSlice = prismic.SharedSlice<"text_columns", TextColumnsSliceVariation>;

/**
 * Primary content in *TitleBlock → Default → Primary*
 */
export interface TitleBlockSliceDefaultPrimary {
	/**
	 * Logo (optional) field in *TitleBlock → Default → Primary*
	 *
	 * - **Field Type**: Image
	 * - **Placeholder**: *None*
	 * - **API ID Path**: title_block.default.primary.logo
	 * - **Documentation**: https://prismic.io/docs/fields/image
	 */
	logo: prismic.ImageField<never>;
	
	/**
	 * Heading field in *TitleBlock → Default → Primary*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: title_block.default.primary.heading
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	heading: prismic.KeyTextField;
	
	/**
	 * Text field in *TitleBlock → Default → Primary*
	 *
	 * - **Field Type**: Rich Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: title_block.default.primary.text
	 * - **Documentation**: https://prismic.io/docs/fields/rich-text
	 */
	text: prismic.RichTextField;
	
	/**
	 * Background field in *TitleBlock → Default → Primary*
	 *
	 * - **Field Type**: Select
	 * - **Placeholder**: *None*
	 * - **Default Value**: charcoal
	 * - **API ID Path**: title_block.default.primary.background
	 * - **Documentation**: https://prismic.io/docs/fields/select
	 */
	background: prismic.SelectField<"charcoal" | "forest" | "bone", "filled">;
}

/**
 * Default variation for TitleBlock Slice
 *
 * - **API ID**: `default`
 * - **Description**: A heading with an optional logo and line of text
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type TitleBlockSliceDefault = prismic.SharedSliceVariation<"default", Simplify<TitleBlockSliceDefaultPrimary>, never>;

/**
 * Slice variation for *TitleBlock*
 */
type TitleBlockSliceVariation = TitleBlockSliceDefault

/**
 * TitleBlock Shared Slice
 *
 * - **API ID**: `title_block`
 * - **Description**: A heading with an optional logo and line of text
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type TitleBlockSlice = prismic.SharedSlice<"title_block", TitleBlockSliceVariation>;

/**
 * Item in *VideoGrid → Default → Primary → Videos*
 */
export interface VideoGridSliceDefaultPrimaryVideosItem {
	/**
	 * Title field in *VideoGrid → Default → Primary → Videos*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: Names the video for screen readers
	 * - **API ID Path**: video_grid.default.primary.videos[].title
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	title: prismic.KeyTextField;
	
	/**
	 * Video file field in *VideoGrid → Default → Primary → Videos*
	 *
	 * - **Field Type**: Link
	 * - **Placeholder**: Upload to the Media Library, or paste the file's web address (https://…/video.mp4)
	 * - **API ID Path**: video_grid.default.primary.videos[].video
	 * - **Documentation**: https://prismic.io/docs/fields/link
	 */
	video: prismic.LinkField<string, string, unknown, prismic.FieldState, never>;
	
	/**
	 * YouTube link (instead of a file) field in *VideoGrid → Default → Primary → Videos*
	 *
	 * - **Field Type**: Embed
	 * - **Placeholder**: *None*
	 * - **API ID Path**: video_grid.default.primary.videos[].embed
	 * - **Documentation**: https://prismic.io/docs/fields/embed
	 */
	embed: prismic.EmbedField
	
	/**
	 * Poster field in *VideoGrid → Default → Primary → Videos*
	 *
	 * - **Field Type**: Image
	 * - **Placeholder**: *None*
	 * - **API ID Path**: video_grid.default.primary.videos[].poster
	 * - **Documentation**: https://prismic.io/docs/fields/image
	 */
	poster: prismic.ImageField<never>;
	
	/**
	 * Captions (.vtt file) field in *VideoGrid → Default → Primary → Videos*
	 *
	 * - **Field Type**: Link to Media
	 * - **Placeholder**: *None*
	 * - **API ID Path**: video_grid.default.primary.videos[].captions
	 * - **Documentation**: https://prismic.io/docs/fields/link-to-media
	 */
	captions: prismic.LinkToMediaField<prismic.FieldState, never>;
	
	/**
	 * Shape (auto: the poster's shape, else 16:9) field in *VideoGrid → Default → Primary → Videos*
	 *
	 * - **Field Type**: Select
	 * - **Placeholder**: *None*
	 * - **Default Value**: auto
	 * - **API ID Path**: video_grid.default.primary.videos[].shape
	 * - **Documentation**: https://prismic.io/docs/fields/select
	 */
	shape: prismic.SelectField<"auto" | "16:9" | "9:16" | "4:5" | "1:1", "filled">;
}

/**
 * Primary content in *VideoGrid → Default → Primary*
 */
export interface VideoGridSliceDefaultPrimary {
	/**
	 * Heading (optional) field in *VideoGrid → Default → Primary*
	 *
	 * - **Field Type**: Text
	 * - **Placeholder**: *None*
	 * - **API ID Path**: video_grid.default.primary.heading
	 * - **Documentation**: https://prismic.io/docs/fields/text
	 */
	heading: prismic.KeyTextField;
	
	/**
	 * Columns (unused: each video takes its own shape, in rows) field in *VideoGrid → Default → Primary*
	 *
	 * - **Field Type**: Select
	 * - **Placeholder**: *None*
	 * - **Default Value**: 2
	 * - **API ID Path**: video_grid.default.primary.columns
	 * - **Documentation**: https://prismic.io/docs/fields/select
	 */
	columns: prismic.SelectField<"1" | "2" | "3" | "4", "filled">;
	
	/**
	 * Videos field in *VideoGrid → Default → Primary*
	 *
	 * - **Field Type**: Group
	 * - **Placeholder**: *None*
	 * - **API ID Path**: video_grid.default.primary.videos[]
	 * - **Documentation**: https://prismic.io/docs/fields/repeatable-group
	 */
	videos: prismic.GroupField<Simplify<VideoGridSliceDefaultPrimaryVideosItem>>;
}

/**
 * Default variation for VideoGrid Slice
 *
 * - **API ID**: `default`
 * - **Description**: A grid of click-to-play videos: uploaded files or YouTube links
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type VideoGridSliceDefault = prismic.SharedSliceVariation<"default", Simplify<VideoGridSliceDefaultPrimary>, never>;

/**
 * Slice variation for *VideoGrid*
 */
type VideoGridSliceVariation = VideoGridSliceDefault

/**
 * VideoGrid Shared Slice
 *
 * - **API ID**: `video_grid`
 * - **Description**: A grid of click-to-play videos: uploaded files or YouTube links
 * - **Documentation**: https://prismic.io/docs/slices
 */
export type VideoGridSlice = prismic.SharedSlice<"video_grid", VideoGridSliceVariation>;

declare module "@prismicio/client" {
	interface CreateClient {
		(repositoryNameOrEndpoint: string, options?: prismic.ClientConfig): prismic.Client<AllDocumentTypes>;
	}
	
	interface CreateWriteClient {
		(repositoryNameOrEndpoint: string, options: prismic.WriteClientConfig): prismic.WriteClient<AllDocumentTypes>;
	}
	
	interface CreateMigration {
		(): prismic.Migration<AllDocumentTypes>;
	}
	
	namespace Content {
		export type {
			BlogPostDocument,
			BlogPostDocumentData,
			BlogPostDocumentDataSlicesSlice,
			CaseStudyDocument,
			CaseStudyDocumentData,
			CaseStudyDocumentDataSlicesSlice,
			FormRepliesDocument,
			FormRepliesDocumentData,
			FormRepliesDocumentDataRepliesItem,
			PageDocument,
			PageDocumentData,
			PageDocumentDataSlicesSlice,
			AllDocumentTypes,
			AccordionSlice,
			AccordionSliceDefaultPrimaryItemsItem,
			AccordionSliceDefaultPrimary,
			AccordionSliceVariation,
			AccordionSliceDefault,
			CaseStudyGridSlice,
			CaseStudyGridSliceDefaultPrimaryCaseStudiesItem,
			CaseStudyGridSliceDefaultPrimary,
			CaseStudyGridSliceVariation,
			CaseStudyGridSliceDefault,
			CreditsSlice,
			CreditsSliceDefaultPrimaryCreditsItem,
			CreditsSliceDefaultPrimary,
			CreditsSliceVariation,
			CreditsSliceDefault,
			CtaBannerSlice,
			CtaBannerSliceDefaultPrimary,
			CtaBannerSliceVariation,
			CtaBannerSliceDefault,
			HeroSlice,
			HeroSliceDefaultPrimary,
			HeroSliceVariation,
			HeroSliceDefault,
			LeadTextSlice,
			LeadTextSliceDefaultPrimary,
			LeadTextSliceVariation,
			LeadTextSliceDefault,
			MarqueeSlice,
			MarqueeSliceDefaultPrimary,
			MarqueeSliceVariation,
			MarqueeSliceDefault,
			MediaCarouselSlice,
			MediaCarouselSliceDefaultPrimarySlidesItem,
			MediaCarouselSliceDefaultPrimary,
			MediaCarouselSliceVariation,
			MediaCarouselSliceDefault,
			MediaTextSlice,
			MediaTextSliceImageRightPrimary,
			MediaTextSliceImageLeftPrimary,
			MediaTextSliceVariation,
			MediaTextSliceImageRight,
			MediaTextSliceImageLeft,
			PhotoGridSlice,
			PhotoGridSliceDefaultPrimaryPhotosItem,
			PhotoGridSliceDefaultPrimary,
			PhotoGridSliceVariation,
			PhotoGridSliceDefault,
			ProfileIntroSlice,
			ProfileIntroSliceDefaultPrimarySectionsItem,
			ProfileIntroSliceDefaultPrimary,
			ProfileIntroSliceVariation,
			ProfileIntroSliceDefault,
			ReelVideoSlice,
			ReelVideoSliceDefaultPrimary,
			ReelVideoSliceVariation,
			ReelVideoSliceDefault,
			RichTextSlice,
			RichTextSliceDefaultPrimary,
			RichTextSliceVariation,
			RichTextSliceDefault,
			SectionGridSlice,
			SectionGridSliceDefaultPrimary,
			SectionGridSliceDefaultItem,
			SectionGridSliceVariation,
			SectionGridSliceDefault,
			TestimonialSlice,
			TestimonialSliceDefaultPrimary,
			TestimonialSliceVariation,
			TestimonialSliceDefault,
			TextBlockSlice,
			TextBlockSliceDefaultPrimary,
			TextBlockSliceVariation,
			TextBlockSliceDefault,
			TextColumnsSlice,
			TextColumnsSliceDefaultPrimaryColumnsItem,
			TextColumnsSliceDefaultPrimary,
			TextColumnsSliceVariation,
			TextColumnsSliceDefault,
			TitleBlockSlice,
			TitleBlockSliceDefaultPrimary,
			TitleBlockSliceVariation,
			TitleBlockSliceDefault,
			VideoGridSlice,
			VideoGridSliceDefaultPrimaryVideosItem,
			VideoGridSliceDefaultPrimary,
			VideoGridSliceVariation,
			VideoGridSliceDefault
		}
	}
}