// Adapted from excalidraw/excalidraw packages/element/src/duplicate.ts at commit 4c00f31ddcc20086bac1020428819fe0b9a30bce
// (MIT; LICENSE in this folder): https://github.com/excalidraw/excalidraw/blob/4c00f31ddcc20086bac1020428819fe0b9a30bce/packages/element/src/duplicate.ts#L103

import { bumpVersion } from "./elementVersion";
import {
  arrayToMap,
  getUpdatedTimestamp,
  randomId,
  randomInteger,
} from "./utils";

import type { ExcalidrawElement, GroupId, Mutable } from "./types";

const deepCopyElement = <T extends ExcalidrawElement>(val: T): Mutable<T> =>
  structuredClone(val);

const getNewGroupIdsForDuplication = (
  groupIds: ExcalidrawElement["groupIds"],
  editingGroupId: GroupId | null,
  mapper: (groupId: GroupId) => GroupId,
) => {
  const copy = [...groupIds];
  const positionOfEditingGroupId = editingGroupId
    ? groupIds.indexOf(editingGroupId)
    : -1;
  const endIndex =
    positionOfEditingGroupId > -1 ? positionOfEditingGroupId : groupIds.length;
  for (let index = 0; index < endIndex; index++) {
    copy[index] = mapper(copy[index]);
  }

  return copy;
};

/**
 * Duplicate an element, often used in the alt-drag operation.
 * @param editingGroupId The current group being edited. The new
 *                       element will inherit this group and its
 *                       parents.
 * @param groupIdMapForOperation A Map that maps old group IDs to
 *                               duplicated ones. If you are duplicating
 *                               multiple elements at once, share this map
 *                               amongst all of them
 * @param element Element to duplicate
 */
export const duplicateElement = <TElement extends ExcalidrawElement>(
  editingGroupId: GroupId | null,
  groupIdMapForOperation: Map<GroupId, GroupId>,
  element: TElement,
  randomizeSeed?: boolean,
): Readonly<TElement> => {
  const copy = deepCopyElement(element);

  copy.id = randomId();
  copy.updated = getUpdatedTimestamp();
  copy.created = copy.updated;
  if (randomizeSeed) {
    copy.seed = randomInteger();
    bumpVersion(copy);
  }

  copy.groupIds = getNewGroupIdsForDuplication(
    copy.groupIds,
    editingGroupId,
    (groupId) => {
      if (!groupIdMapForOperation.has(groupId)) {
        groupIdMapForOperation.set(groupId, randomId());
      }
      return groupIdMapForOperation.get(groupId)!;
    },
  );
  return copy;
};

/**
 * Folds the elements returned by the host (`props.onDuplicate`) back into the
 * duplicates the editor created.
 *
 * - A returned element with a duplicate's id is shallow-merged into that
 *   duplicate, which takes its place in the returned array.
 * - A duplicate missing from the returned array (or returned as deleted) is
 *   vetoed.
 * - Any other returned element is used as is.
 * - `false` vetoes all the duplicates.
 *
 * @returns next elements, and the duplicates that weren't vetoed
 */
export const reconcileDuplicatedElements = <
  TDuplicate extends ExcalidrawElement,
>(
  /** what the host returned from `props.onDuplicate`, if anything */
  hostElements: readonly ExcalidrawElement[] | void | false,
  /** elements that were passed to the host */
  nextElements: ExcalidrawElement[],
  duplicatedElements: TDuplicate[],
): {
  elements: ExcalidrawElement[];
  duplicatedElements: TDuplicate[];
} => {
  if (hostElements === false) {
    return { elements: nextElements, duplicatedElements: [] };
  }

  if (!hostElements) {
    return { elements: nextElements, duplicatedElements };
  }

  const duplicatesMap = arrayToMap(duplicatedElements);
  // (if a duplicate is returned more than once, the last one wins)
  const hostDuplicates = new Map<ExcalidrawElement["id"], ExcalidrawElement>();

  for (const element of hostElements) {
    if (duplicatesMap.has(element.id)) {
      hostDuplicates.set(element.id, element);
    }
  }

  const survivedIds = new Set<ExcalidrawElement["id"]>();

  for (const [id, element] of hostDuplicates) {
    const duplicate = duplicatesMap.get(id)!;

    if (element !== duplicate) {
      Object.assign(duplicate, element);
      bumpVersion(duplicate);
    }

    if (!duplicate.isDeleted) {
      survivedIds.add(id);
    }
  }

  const elements: ExcalidrawElement[] = [];

  for (const element of hostElements) {
    const duplicate = duplicatesMap.get(element.id);

    if (!duplicate) {
      elements.push(element);
    } else if (
      survivedIds.has(element.id) &&
      hostDuplicates.get(element.id) === element
    ) {
      elements.push(duplicate);
    }
  }

  if (survivedIds.size === duplicatedElements.length) {
    return { elements, duplicatedElements };
  }

  return {
    elements,
    duplicatedElements: duplicatedElements.filter((duplicate) =>
      survivedIds.has(duplicate.id),
    ),
  };
};
