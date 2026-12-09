import { Text } from '../../components/forms/forms';
import type { HomeBlock } from '@sayman/web-shared/lib/shared/types.ts';
import type { CmsMenuItem } from './cms-menu-editor';
import {
  bannerFields,
  blockFields,
  translatedBlocks,
  translatedMenu,
} from './site-translation-model';

export { translatedBlocks, translatedMenu };

const labels = {
  eyebrow: 'Eyebrow',
  title: 'Title',
  description: 'Description',
  action: 'Button label',
  watermark: 'Decorative text',
};

function MenuLabels({
  items,
  onChange,
}: {
  items: CmsMenuItem[];
  onChange: (items: CmsMenuItem[]) => void;
}) {
  return items.map((item, index) => {
    const update = (change: Partial<CmsMenuItem>) =>
      onChange(items.map((entry, i) => (i === index ? { ...entry, ...change } : entry)));
    return (
      <div key={index} className="cms-translation-menu-label">
        <Text
          label={item.href}
          required
          value={item.label}
          onChange={(label) => update({ label })}
        />
        {item.children?.length ? (
          <MenuLabels items={item.children} onChange={(children) => update({ children })} />
        ) : null}
      </div>
    );
  });
}

export function SiteTranslationFields({
  nav,
  blocks,
  onNavChange,
  onBlocksChange,
}: {
  nav: CmsMenuItem[];
  blocks: HomeBlock[];
  onNavChange: (value: CmsMenuItem[]) => void;
  onBlocksChange: (value: HomeBlock[]) => void;
}) {
  return (
    <>
      <fieldset>
        <legend>برچسب انگلیسی منو</legend>
        <MenuLabels items={nav} onChange={onNavChange} />
      </fieldset>
      <fieldset>
        <legend>متن انگلیسی بخش‌های خانه</legend>
        {blocks.map((block, blockIndex) => {
          const fields = blockFields.filter((field) => block[field] !== undefined);
          const hasRichItems = Boolean(
            block.items?.length ||
              block.slides?.length ||
              block.badges?.length ||
              block.faqs?.length,
          );
          if (!fields.length && !hasRichItems) return null;
          const update = (change: Partial<HomeBlock>) =>
            onBlocksChange(
              blocks.map((entry, i) => (i === blockIndex ? { ...entry, ...change } : entry)),
            );
          return (
            <fieldset key={block.id}>
              <legend>{block.id}</legend>
              {fields.map((field) => (
                <Text
                  key={field}
                  label={labels[field]}
                  value={block[field] ?? ''}
                  onChange={(value) => update({ [field]: value })}
                />
              ))}
              {block.items?.map((banner, bannerIndex) => (
                <fieldset key={bannerIndex}>
                  <legend>{banner.href}</legend>
                  {bannerFields
                    .filter((field) => banner[field] !== undefined)
                    .map((field) => (
                      <Text
                        key={field}
                        label={labels[field]}
                        value={banner[field] ?? ''}
                        onChange={(value) =>
                          update({
                            items: block.items?.map((item, i) =>
                              i === bannerIndex ? { ...item, [field]: value } : item,
                            ),
                          })
                        }
                      />
                    ))}
                </fieldset>
              ))}
              {block.slides?.map((slide, slideIndex) => (
                <fieldset key={`slide-${slideIndex}`}>
                  <legend>Slide {slideIndex + 1}</legend>
                  <Text
                    label="Title"
                    value={slide.title ?? ''}
                    onChange={(value) =>
                      update({
                        slides: block.slides?.map((s, i) =>
                          i === slideIndex ? { ...s, title: value } : s,
                        ),
                      })
                    }
                  />
                  {slide.eyebrow !== undefined && (
                    <Text
                      label="Eyebrow"
                      value={slide.eyebrow ?? ''}
                      onChange={(value) =>
                        update({
                          slides: block.slides?.map((s, i) =>
                            i === slideIndex ? { ...s, eyebrow: value } : s,
                          ),
                        })
                      }
                    />
                  )}
                  {slide.description !== undefined && (
                    <Text
                      label="Description"
                      value={slide.description ?? ''}
                      onChange={(value) =>
                        update({
                          slides: block.slides?.map((s, i) =>
                            i === slideIndex ? { ...s, description: value } : s,
                          ),
                        })
                      }
                    />
                  )}
                  {slide.action !== undefined && (
                    <Text
                      label="Button label"
                      value={slide.action ?? ''}
                      onChange={(value) =>
                        update({
                          slides: block.slides?.map((s, i) =>
                            i === slideIndex ? { ...s, action: value } : s,
                          ),
                        })
                      }
                    />
                  )}
                </fieldset>
              ))}
              {block.badges?.map((badge, badgeIndex) => (
                <fieldset key={`badge-${badgeIndex}`}>
                  <legend>Badge {badgeIndex + 1}</legend>
                  <Text
                    label="Title"
                    value={badge.title ?? ''}
                    onChange={(value) =>
                      update({
                        badges: block.badges?.map((b, i) =>
                          i === badgeIndex ? { ...b, title: value } : b,
                        ),
                      })
                    }
                  />
                  {badge.description !== undefined && (
                    <Text
                      label="Description"
                      value={badge.description ?? ''}
                      onChange={(value) =>
                        update({
                          badges: block.badges?.map((b, i) =>
                            i === badgeIndex ? { ...b, description: value } : b,
                          ),
                        })
                      }
                    />
                  )}
                </fieldset>
              ))}
              {block.faqs?.map((faq, faqIndex) => (
                <fieldset key={`faq-${faqIndex}`}>
                  <legend>FAQ {faqIndex + 1}</legend>
                  <Text
                    label="Question"
                    value={faq.question ?? ''}
                    onChange={(value) =>
                      update({
                        faqs: block.faqs?.map((f, i) =>
                          i === faqIndex ? { ...f, question: value } : f,
                        ),
                      })
                    }
                  />
                  <Text
                    label="Answer"
                    value={faq.answer ?? ''}
                    onChange={(value) =>
                      update({
                        faqs: block.faqs?.map((f, i) =>
                          i === faqIndex ? { ...f, answer: value } : f,
                        ),
                      })
                    }
                  />
                </fieldset>
              ))}
            </fieldset>
          );
        })}
      </fieldset>
    </>
  );
}
